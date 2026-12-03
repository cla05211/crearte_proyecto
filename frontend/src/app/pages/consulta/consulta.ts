import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import { ConsultasService } from '../../services/consultas/consultas';
import { ConsultaAsignadaDTO, OrigenConsulta } from '../../services/consultas/dto/dto';
import { NIVELES, ORIENTACIONES, PROVINCIAS } from '../../utils/opciones-colegio';
import { soloDigitos, telefonoValido } from '../../utils/telefono';

const MINIMO_EGRESADOS = 18;
type CampoFormulario = 'nombre' | 'colegio' | 'localidad' | 'provincia' | 'modalidad' | 'nivel' | 'cantidad_egresados' | 'promo' | 'nro_wpp';
const ORIGENES: OrigenConsulta[] = ['whatsapp', 'instagram', 'facebook', 'tiktok', 'otro'];

@Component({
  selector: 'app-consulta',
  imports: [ReactiveFormsModule],
  templateUrl: './consulta.html',
  styleUrl: './consulta.css',
})
export class Consulta
{
    private consultas = inject(ConsultasService);
    private route = inject(ActivatedRoute);

    readonly provincias = PROVINCIAS;
    readonly modalidades = ORIENTACIONES;
    readonly niveles = NIVELES;
    readonly minimoEgresados = MINIMO_EGRESADOS;

    // Promo: solo el año actual y el siguiente
    private readonly anioActual = new Date().getFullYear();
    readonly promos = [this.anioActual, this.anioActual + 1];

    readonly enviando = signal(false);
    readonly error = signal('');
    readonly resultado = signal<ConsultaAsignadaDTO | null>(null);
    // Pantalla del mínimo: se muestra si mandan el form con menos de 18 egresados (no se guarda nada)
    readonly minimoNoAlcanzado = signal(false);

    formulario = new FormGroup({
        nombre: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
        colegio: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
        localidad: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
        zona_sur: new FormControl(false, { nonNullable: true }),
        provincia: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
        modalidad: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
        nivel: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
        cantidad_egresados: new FormControl<number | null>(null, [Validators.required, Validators.min(MINIMO_EGRESADOS)]),
        promo: new FormControl<number | null>(null, [Validators.required]),
        nro_wpp: new FormControl('', { nonNullable: true, validators: [Validators.required, (c) => telefonoValido(c.value) ? null : { telefono: true }] }),
    });

    // Cartel del mínimo: aparece apenas escriben un número menor a 18
    private readonly cantidad = toSignal(this.formulario.controls.cantidad_egresados.valueChanges, { initialValue: null });
    readonly debajoDelMinimo = computed(() =>
    {
        const valor = this.cantidad();
        return valor !== null && valor !== undefined && String(valor) !== '' && Number(valor) < MINIMO_EGRESADOS;
    });

    // Zona sur: solo tiene sentido en provincia de Buenos Aires
    private readonly provincia = toSignal(this.formulario.controls.provincia.valueChanges, { initialValue: '' });
    readonly esBuenosAires = computed(() => this.provincia() === 'Buenos Aires');

    constructor()
    {
        // Si cambian a otra provincia, se desmarca zona sur para que no viaje marcado sin verse
        this.formulario.controls.provincia.valueChanges.pipe(takeUntilDestroyed()).subscribe((provincia) =>
        {
            if (provincia !== 'Buenos Aires')
            {
                this.formulario.controls.zona_sur.setValue(false);
            }
        });
    }

    // ?origen=instagram en el link de cada red, para saber por dónde llegó
    private origen(): OrigenConsulta
    {
        const origen = (this.route.snapshot.queryParamMap.get('origen') ?? '').toLowerCase() as OrigenConsulta;
        return ORIGENES.includes(origen) ? origen : 'otro';
    }

    errorCampo(campo: CampoFormulario): string | null
    {
        const control = this.formulario.controls[campo];

        if (!control.touched || control.valid)
        {
            return null;
        }
        if (control.hasError('required'))
        {
            return 'Este campo es obligatorio.';
        }
        if (control.hasError('telefono'))
        {
            return 'Ingresá código de área + número, sin 0 ni 15. Ej: 11 2345-6789';
        }
        return null;
    }

    async enviar()
    {
        if (this.debajoDelMinimo())
        {
            this.minimoNoAlcanzado.set(true);
            window.scrollTo({ top: 0 });
            return;
        }

        if (this.formulario.invalid)
        {
            this.formulario.markAllAsTouched();
            return;
        }

        const datos = this.formulario.getRawValue();
        this.enviando.set(true);
        this.error.set('');

        try
        {
            const respuesta = await firstValueFrom(this.consultas.enviarConsulta({
                origen: this.origen(),
                nombre: datos.nombre.trim(),
                colegio: datos.colegio.trim(),
                localidad: datos.localidad.trim(),
                provincia: datos.provincia,
                modalidad: datos.modalidad,
                nivel: datos.nivel as 'jardin' | 'primaria' | 'secundaria',
                cantidad_egresados: Number(datos.cantidad_egresados),
                promo: Number(datos.promo),
                nro_wpp: `+54 ${datos.nro_wpp.trim()}`,
                zona_sur: datos.zona_sur,
            }));

            this.resultado.set(respuesta);
            window.scrollTo({ top: 0 });
        }
        catch (err: any)
        {
            const mensaje = err?.error?.message;
            this.error.set(typeof mensaje === 'string' ? mensaje : 'No pudimos enviar tu consulta. Probá de nuevo en unos minutos.');
        }
        finally
        {
            this.enviando.set(false);
        }
    }

    // Vuelve al formulario con los datos que ya habían cargado
    volverAlFormulario()
    {
        this.minimoNoAlcanzado.set(false);
        window.scrollTo({ top: 0 });
    }

    // Link de WhatsApp a la vendedora, con el mensaje ya escrito (incluye el código de consulta)
    readonly linkWhatsapp = computed(() =>
    {
        const r = this.resultado();
        if (!r?.vendedora_wpp)
        {
            return null;
        }

        const datos = this.formulario.getRawValue();
        const nivel = this.niveles.find((n) => n.value === datos.nivel)?.label ?? datos.nivel;
        const primerNombre = this.nombreVendedora();
        const texto =
            `¡Hola${primerNombre ? ' ' + primerNombre : ''}! Soy ${datos.nombre.trim()}, del ${datos.colegio.trim()} ` +
            `(${datos.localidad.trim()}). ${nivel}, promo ${datos.promo}. Consulta #${r.id_consulta}`;

        return `https://wa.me/${soloDigitos(r.vendedora_wpp)}?text=${encodeURIComponent(texto)}`;
    });

    // Solo el primer nombre de la vendedora (sin apellido)
    readonly nombreVendedora = computed(() => (this.resultado()?.vendedora ?? '').trim().split(' ')[0]);

    readonly nombreCliente = computed(() => (this.resultado() ? this.formulario.getRawValue().nombre.trim().split(' ')[0] : ''));
}
