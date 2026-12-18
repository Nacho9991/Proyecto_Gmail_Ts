import { Bandeja } from "./Bandeja"
import { Correo } from "./Correo"
import { NombreBandeja } from "./NombreBandeja"
import type { Contacto } from "./Contacto"
import type { IConsultaCorreos } from "./IConsultaCorreos"
import type { IGestionBandejas } from "./IGestionBandejas"
import type { IRedaccionCorreos } from "./IRedaccionCorreos"
import { BandejaDeEntrada } from "./BandejaDeEntrada"
import { BandejaDeEnviados } from "./BandejaDeEnviados"

export class GestorDeCorreos implements IConsultaCorreos, IGestionBandejas, IRedaccionCorreos {
    private readonly origenes: Map<number, NombreBandeja> = new Map()
    private readonly bandejas: Record<NombreBandeja, Bandeja> = {  // Ejemplo de composición 
    [NombreBandeja.ENTRADA]: new BandejaDeEntrada(),               // GestorDeCorreos crea y mantiene sus propias bandejas internas
    [NombreBandeja.ENVIADOS]: new BandejaDeEnviados(),
    [NombreBandeja.BORRADORES]: new Bandeja(),
    [NombreBandeja.ELIMINADOS]: new Bandeja()
    }

    private getBandeja(nombre: NombreBandeja): Bandeja {
        return this.bandejas[nombre]
    }

    private getOrigen(id: number): NombreBandeja | undefined {
        return this.origenes.get(id)
    }

    private setOrigen(id: number, origen: NombreBandeja | undefined): void {
        origen === undefined ? this.origenes.delete(id) : this.origenes.set(id, origen)
    }

    consultar(nombre: NombreBandeja): ReadonlyArray<Correo> {
        return this.getBandeja(nombre).getCorreos()
    }

    obtenerNoLeidos(bandeja: NombreBandeja): ReadonlyArray<Correo> {
        return this.consultar(bandeja).filter((correo) => !correo.estaLeido())
    }

    consultarFavoritos(): ReadonlyArray<Correo> {
    return Object.values(NombreBandeja)
        .filter((nombre) => nombre !== NombreBandeja.ELIMINADOS)
        .flatMap((nombre) => this.consultar(nombre))
        .filter((correo) => correo.esFavorito())
    }

    private buscarUbicacion(id: number): NombreBandeja | undefined {
        return Object.values(NombreBandeja).find((nombre) =>
            this.consultar(nombre).some((correo) => correo.getId() === id)
        )
    }

    agregar(correo: Correo, destino: NombreBandeja): boolean {
    const sinUbicacion = this.buscarUbicacion(correo.getId()) === undefined
    const destinoPermitido = destino !== NombreBandeja.ELIMINADOS
    return sinUbicacion && destinoPermitido && this.getBandeja(destino).agregar(correo)
    }
 
    guardarBorrador(correo: Correo): boolean {
        return this.agregar(correo, NombreBandeja.BORRADORES)
    }

    editarBorrador(id: number, asunto: string, cuerpo: string, remitente: Contacto, destinatarios: Contacto[]): boolean {
        const borrador = this.consultar(NombreBandeja.BORRADORES).find((correo) => correo.getId() === id)
        borrador !== undefined && borrador.editar(asunto, cuerpo, remitente, destinatarios)
        return borrador !== undefined
    }

    mover(id: number, destino: NombreBandeja): boolean {
        const origen = this.buscarUbicacion(id)
        return origen !== undefined && (origen === destino || this.cambiarBandeja(id, origen, destino))
    }

    private cambiarBandeja(id: number, origen: NombreBandeja, destino: NombreBandeja): boolean {
        return destino === NombreBandeja.ELIMINADOS
            ? this.eliminar(id)
            : origen === NombreBandeja.ELIMINADOS
                ? destino === this.getOrigen(id) && this.restaurar(id)
                : this.moverBorradorValido(id, origen, destino)
    }

    private moverBorradorValido(id: number, origen: NombreBandeja, destino: NombreBandeja): boolean {
        return origen === NombreBandeja.BORRADORES && destino === NombreBandeja.ENVIADOS &&
            this.consultar(origen).some((correo) => correo.getId() === id && correo.esValido()) &&
            this.trasladar(id, origen, destino)
    }

    eliminar(id: number): boolean {
        const origen = this.buscarUbicacion(id)
        const eliminado = origen !== undefined && origen !== NombreBandeja.ELIMINADOS &&
            this.trasladar(id, origen, NombreBandeja.ELIMINADOS)
        eliminado && origen !== undefined && this.setOrigen(id, origen)
        return eliminado
    }

    restaurar(id: number): boolean {
        const origen = this.getOrigen(id)
        const restaurado = origen !== undefined && this.buscarUbicacion(id) === NombreBandeja.ELIMINADOS && (
            this.trasladar(id, NombreBandeja.ELIMINADOS, origen)
        )
        restaurado && this.setOrigen(id, undefined)
        return restaurado
    }

    private trasladar(id: number, origen: NombreBandeja, destino: NombreBandeja): boolean {
        const correo = this.consultar(origen).find((actual) => actual.getId() === id)
        return correo !== undefined && this.getBandeja(destino).agregar(correo) && this.getBandeja(origen).quitar(id)
    }

    enviar(correo: Correo, casillas?: ReadonlyMap<string, GestorDeCorreos>): boolean {
        const destinos = casillas === undefined ? [] : [...new Set(
            correo.getDestinatarios().map((destinatario) => casillas.get(destinatario.getEmail()))
        )]
        const destinosDisponibles = destinos.every((destino) =>
            destino !== undefined && destino !== this && destino.buscarUbicacion(correo.getId()) === undefined
        )
        const ubicacion = this.buscarUbicacion(correo.getId())
        const esBorrador = ubicacion === NombreBandeja.BORRADORES
        const esNuevo = ubicacion === undefined
        return correo.esValido() && destinosDisponibles && (
            esBorrador
            ? this.moverBorradorValido(correo.getId(), NombreBandeja.BORRADORES, NombreBandeja.ENVIADOS)
            : esNuevo && this.agregar(correo, NombreBandeja.ENVIADOS)
        ) && destinos.every((destino) =>
            destino !== undefined && destino.agregar(correo, NombreBandeja.ENTRADA)
        )
    }
}
