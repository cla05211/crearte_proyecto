import { Json } from '../types/supabase';
import { AgregadoProductoPedidoDTO } from './dto/AgregadoProductoPedido.dto';
import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';
import { BadRequestException } from '@nestjs/common';
import { ProductoPedidoDTO } from './dto/ProductoPedido.dto';
import { EliminarProductoPedidoDTO } from './dto/EliminarProductoPedido.dto';
import { ModificarDescripcionProductoPedido } from './dto/ModificarDescripcionProductoPedido';
import { ModificarCantidadProductoPedido } from './dto/ModificarCantidadProductoPedido';
import { ProductoPedidoResponseDTO } from './dto/ProductoPedidoResponse.dto copy';
import { ProductoPedidoResponseConNombreOriginalDTO } from './dto/ProductoPedidoResponse.dto';
import { productosPedidoIdNombreDTO } from './dto/productosPedidoPortalClienteDTO';
import { calcularSeniaTotal } from '../pagos/estadoSeña.util';
import { table } from 'console';

@Injectable()
export class ProductosPedidoService 
{
    constructor(private sb: SupabaseService){}
    
    async crearPedido(pedidosDtos: ProductoPedidoDTO[])
    {
        var mensaje = "Exito";

        const { data, error } = await this.sb.supabase
        .from('productos_pedidos')
        .insert(pedidosDtos.map(p => ({ ...p, agregados: (p.agregados ?? []) as unknown as NonNullable<Json> })))
        .select();

        if (error) 
        {
            throw new BadRequestException(error.message);
        }

        return mensaje;
    }

    async eliminarProductoPedido(dto: EliminarProductoPedidoDTO)
    {
        const { data, error } = await this.sb.supabase
            .from('productos_pedidos')
            .delete()
            .eq('id_pedido', dto.id_pedido)
            .eq('id_producto_original', dto.id_producto_original)
            .single()

        if (error) 
        {
            throw new InternalServerErrorException(`No se pudo eliminar el producto del pedido. ${error.message}`);
        }

        return data;       
    }

    async eliminarTodosProductosPedido(idPedido: number)
    {
        const { data, error } = await this.sb.supabase
        .from('productos_pedidos')
        .delete()
        .eq('id_pedido', idPedido)

        if (error) 
        {
            throw new InternalServerErrorException(`No se pudo eliminar el producto del pedido. ${error.message}`);
        }

        return data;      
    }

    async modificarDescripcionProductoPedido(dto: ModificarDescripcionProductoPedido)
    {
        const { data, error } = await this.sb.supabase
        .from("productos_pedidos")
        .update({ descripcion: dto.descripcion })
        .eq("id_pedido", dto.id_pedido)
        .eq("id_producto_original", dto.id_producto_original)
        .select()
        .single();

        if (error) 
        {
            throw new Error(error.message);
        }

        return data.descripcion;
    }

    async modificarCantidadProducto(dto: ModificarCantidadProductoPedido)
    {
        const { data, error } = await this.sb.supabase
        .from("productos_pedidos")
        .update({ cantidad: dto.cantidad})
        .eq("id_pedido", dto.id_pedido)
        .eq("id_producto_original", dto.id_producto_original)
        .select()
        .single();

        if (error) 
        {
            throw new Error(error.message);
        }

        return data.cantidad;
    }

    async traerProductosPedidoConNombreProducto(idPedido: number):Promise<ProductoPedidoResponseConNombreOriginalDTO[]>
    {
        const {data,error} = await this.sb.supabase
            .from('productos_pedidos')
            .select('*, productos(nombre)')
            .eq('id_pedido',idPedido);

        if (error) 
        {
            throw new BadRequestException(error.message);
        }

        const productos: ProductoPedidoResponseConNombreOriginalDTO[] = data.map(p => ({
            id: p.id,
            id_pedido: p.id_pedido,
            id_producto_original: p.id_producto_original,
            descripcion: p.descripcion,
            valor_senia: p.valor_senia,
            valor_cuota: p.valor_cuota,
            precio_manual: p.precio_manual === null ? null : Number(p.precio_manual),
            cantidad: p.cantidad,
            agregados: (p.agregados ?? []) as unknown as AgregadoProductoPedidoDTO[],
            nombreProductoOriginal: p.productos.nombre,
        }));

        return productos;  
    }

    async traerSeniaTotal(idPedido: number): Promise<number|null>
    {
        const {data,error} = await this.sb.supabase
        .from('pedidos')
        .select('senia_total, productos_pedidos(valor_senia, cantidad)')
        .eq('id',idPedido)
        .single();

        if (error)
        {
            throw new BadRequestException(error.message);
        }

        if (data.senia_total === null && data.productos_pedidos.length === 0)
        {
            return null;
        }

        return calcularSeniaTotal(data.senia_total, data.productos_pedidos);
    }

    async traerProductosPedidosComponentes(idPedido: number): Promise<productosPedidoIdNombreDTO[]>
    {
        const { data, error } = await this.sb.supabase
            .from('productos_pedidos')
            .select('productos(id, nombre)')
            .eq('id_pedido', idPedido);

        if (error)
        {
            throw new BadRequestException(error.message);
        }

        const productos: productosPedidoIdNombreDTO[] = [];

        for (const productoPedido of data)
        {
            const componentes = await this.traerComponentesCombo(productoPedido.productos.id);

            if (componentes.length > 0)
            {
                for (const componente of componentes)
                {
                    productos.push({
                        idProductoOriginal: componente.id,
                        nombreProducto: componente.nombre,
                    });
                }
            }
            else
            {
                productos.push({
                    idProductoOriginal: productoPedido.productos.id,
                    nombreProducto: productoPedido.productos.nombre,
                });
            }
        }

        const sinRepetidos = productos.filter((elemento, index, self) => index === self.findIndex(e => e.idProductoOriginal === elemento.idProductoOriginal));

        return sinRepetidos;
    }

    private async traerComponentesCombo(idProducto: number): Promise<{ id: number; nombre: string }[]>
    {
        const { data, error } = await this.sb.supabase
            .from('producto_componentes')
            .select('productos!id_producto_componente(id, nombre)')
            .eq('id_producto_combo', idProducto);

        if (error)
        {
            throw new BadRequestException(error.message);
        }

        return data.map(item => ({ id: item.productos.id, nombre: item.productos.nombre }));
    }
}
