import { Bandeja } from "./Bandeja"
import type { Correo } from "./Correo"

export class BandejaDeEntrada extends Bandeja {              // Ejemplo de herencia, BandejaDeEntrada hereda de Bandeja
    protected override aceptaCorreo(correo: Correo): boolean {
        return correo.esValido()
    }
}