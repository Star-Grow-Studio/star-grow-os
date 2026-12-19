/** La contraseña fue correcta pero la cuenta pide el código de la app. */
export class TwoFactorRequired extends Error {
  constructor(readonly challenge: string) {
    super('two-factor-required');
  }
}
