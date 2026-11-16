export interface LoginFormData {
  readonly email: string;
  readonly password: string;
  readonly remember: boolean;
}

export interface LoginFormState {
  readonly isSubmitting: boolean;
  readonly errorMessage: string | null;
}
