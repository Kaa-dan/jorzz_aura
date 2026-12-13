import Image from "next/image";
import { LoginForm } from "@/components/admin/LoginForm";

export const metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <div className="flex flex-1 items-center justify-center bg-cream px-4">
      <div className="w-full max-w-sm bg-ivory px-6 py-8 shadow-sm sm:p-8">
        <Image src="/brand/jr-monogram.png" alt="" width={64} height={64} priority className="mx-auto mb-4 h-16 w-16 rounded-full ring-1 ring-gold/40" />
        <p className="text-center font-serif text-2xl tracking-[0.2em] uppercase">
          Jorzz <span className="text-gold-dark">Aura</span>
        </p>
        <p className="mt-1 text-center text-xs uppercase tracking-[0.2em] text-muted">Admin</p>
        <LoginForm />
      </div>
    </div>
  );
}
