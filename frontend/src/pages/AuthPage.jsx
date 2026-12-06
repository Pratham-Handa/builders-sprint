import { SignIn, SignUp } from "@clerk/react";
import { Logo, Mono, Mascot } from "@/components/wt/ui";
import { LOGO } from "@/components/wt/brand";

export default function AuthPage({ mode }) {
  return (
    <div className="grid min-h-screen bg-white font-body lg:grid-cols-[1fr_1.1fr]">
      <div className="relative hidden flex-col justify-between overflow-hidden bg-[#121212] p-10 text-white lg:flex">
        <div className="relative z-10 h-44 w-72 overflow-hidden"><img src={LOGO} alt="Wingtern" className="absolute left-1/2 top-1/2 w-[780px] max-w-none -translate-x-1/2 -translate-y-1/2" /></div>
        <div className="relative z-10">
          <Mono className="text-xs uppercase tracking-[0.14em] text-sun">verified or it doesn't count</Mono>
          <p className="mt-4 max-w-md font-display text-5xl font-black leading-[1.05]">A number you can explain in an interview.</p>
          <p className="mt-4 max-w-md text-base text-slate-300">Code first. Confidence on every finding. A viva before any point is called verified.</p>
        </div>
        <Mascot className="absolute -bottom-6 right-4 z-0 h-56 w-56 opacity-95" />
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
