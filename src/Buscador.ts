import type { IBuscador } from "./IBuscador"
import type { Correo } from "./Correo"

export class Buscador implements IBuscador {
    // DEPENDENCIA: Buscador utiliza Correo para realizar la búsqueda.
    // Recibe los correos como parámetros; no los guarda en atributos
    buscar(texto: string, correos: ReadonlyArray<Correo>): ReadonlyArray<Correo> {
        const textoBuscado = texto.trim().toLowerCase()
        return correos.filter((correo) => this.coincide(correo, textoBuscado))  //mirar aca
    }

    // Usa un objeto Correo durante esta operación.
    private coincide(correo: Correo, texto: string): boolean {
        const campos = [
            // Depende de los métodos de Correo para consultar sus datos.
            correo.getAsunto(),   //mirar aca
            correo.getCuerpo(),
            correo.getRemitente().getNombre(),
            correo.getRemitente().getEmail(),
            ...correo.getDestinatarios().flatMap((d) => [d.getNombre(), d.getEmail()])
        ]
        return texto.length > 0 && campos.some((campo) => campo.toLowerCase().includes(texto)) //mirar aca
    }
}