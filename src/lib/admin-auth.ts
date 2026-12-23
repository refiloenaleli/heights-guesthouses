type AuthError = { message: string };

export interface AdminAuthAdapter {
  signInWithPassword(credentials: {
    email: string;
    password: string;
  }): Promise<{ data: { user: { id: string } | null }; error: AuthError | null }>;
  hasAdminRole(userId: string): PromiseLike<{
    data: boolean | null;
    error: AuthError | null;
  }>;
  signOut(): Promise<void>;
}

export type AdminLoginResult = { ok: true } | { ok: false; message: string };

export async function authenticateAdmin(
  email: string,
  password: string,
  auth: AdminAuthAdapter,
): Promise<AdminLoginResult> {
  const { data, error } = await auth.signInWithPassword({ email, password });

  if (error) {
    return {
      ok: false,
      message:
        error.message === "Invalid login credentials"
          ? "Incorrect email or password. Please try again."
          : error.message,
    };
  }
  if (!data.user) return { ok: false, message: "Sign-in did not return a user account." };

  const { data: isAdmin, error: roleError } = await auth.hasAdminRole(data.user.id);
  if (roleError) {
    await auth.signOut();
    return { ok: false, message: `Could not verify admin access: ${roleError.message}` };
  }
  if (!isAdmin) {
    await auth.signOut();
    return {
      ok: false,
      message:
        "This account does not have admin access. Ask the site owner to grant your account the admin role.",
    };
  }

  return { ok: true };
}
