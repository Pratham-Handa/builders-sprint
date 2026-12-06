import { SignIn, SignUp } from "@clerk/react";
import { Logo, Mono } from "@/components/wt/ui";

export default function AuthPage({ mode }) {
  return (
    <div className="grid min-h-screen bg-white font-body lg:grid-cols-[1fr_1.1fr]">
      <div className="hidden flex-col justify-between bg-obsidian p-10 text-white lg:flex">
        <Logo dark />
        <div>
          <Mono className="text-xs uppercase tracking-[0.14em] text-signal">verified or it doesn't count</Mono>
          <p className="mt-4 max-w-md font-display text-4xl font-bold leading-tight">A number you can explain in an interview.</p>
          <p className="mt-4 max-w-md text-sm text-slate-400">Code first. Confidence on every finding. A viva before any point is called verified.</p>
        </div>
        <p className="text-xs text-slate-500">Wingtern V1 · built for Indian CS students</p>
      </div>
      <div className="flex flex-col items-center justify-center gap-6 p-6">
        <div className="lg:hidden"><Logo /></div>
        {mode === "up" ? (
          <SignUp routing="path" path="/sign-up" signInUrl="/sign-in" />
        ) : (
          <SignIn routing="path" path="/sign-in" signUpUrl="/sign-up" withSignUp />
        )}
      </div>
    </div>
  );
}
