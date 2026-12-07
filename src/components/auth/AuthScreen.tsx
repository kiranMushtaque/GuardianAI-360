import { isValidPhone, normalizePhone } from "../../utils/phone";
// import React, { useState, useEffect } from "react";
// import {
//   Lock,
//   Mail,
//   User,
//   Phone,
//   Fingerprint,
//   ArrowRight,
//   CheckCircle2,
//   Eye,
//   EyeOff,
//   MapPin,
//   Users,
//   BotMessageSquare,
// } from "lucide-react";
// import { useApp } from "../../context/AppState";
// import { UserRole } from "../../types";
// import { IglooBackground } from "../../components/ui/IglooBackground";

// import LogoParticleReveal from "../../components/ui/LogoParticleReveal";

// export const AuthScreen: React.FC = () => {
//   const { t } = useTranslation();
//   const { login, signup, resetPassword, setIsPrivacyModalOpen } = useApp();

//   const [isSignup, setIsSignup] = useState<boolean>(false);
//   const [isForgot, setIsForgot] = useState<boolean>(false);
//   const [forgotSent, setForgotSent] = useState<boolean>(false);
//   const [isLoading, setIsLoading] = useState<boolean>(false);
//   const [error, setError] = useState<string | null>(null);

//   const [showPassword, setShowPassword] = useState<boolean>(false);

//   const [name, setName] = useState("");
//   const [email, setEmail] = useState("");
//   const [phone, setPhone] = useState("");
//   const [password, setPassword] = useState("");
//   const [role, setRole] = useState<UserRole>("Woman");
//   const [isConsentChecked, setIsConsentChecked] = useState(false);
//   // Granular per-category consent flags (all default to true)
//   const [consentLocation, setConsentLocation] = useState(true);
//   const [consentContacts, setConsentContacts] = useState(true);
//   const [consentAiChat, setConsentAiChat] = useState(true);

//   // --- Splash sequence: logo forms first, then the login card fades in ---
//   const [stage, setStage] = useState<"intro" | "login">("intro");
//   const [introFadingOut, setIntroFadingOut] = useState(false);
//   const [cardVisible, setCardVisible] = useState(false);

//   const handleLogoFormed = () => {
//     // Brief hold so the fully-formed logo registers before it hands off
//     setTimeout(() => {
//       setIntroFadingOut(true);
//       setTimeout(() => setStage("login"), 700); // matches the fade-out duration below
//     }, 500);
//   };

//   useEffect(() => {
//     if (stage === "login") {
//       // Mount at opacity-0 first, then flip on the next tick so the
//       // transition actually animates instead of snapping in
//       const id = requestAnimationFrame(() => setCardVisible(true));
//       return () => cancelAnimationFrame(id);
//     }
//   }, [stage]);

//   const clearAuthFields = () => {
//     setName("");
//     setEmail("");
//     setPhone("");
//     setPassword("");
//     setRole("Woman");
//     setError(null);
//     setForgotSent(false);
//     setIsConsentChecked(false);
//     setConsentLocation(true);
//     setConsentContacts(true);
//     setConsentAiChat(true);
//   };

//   const getFriendlyAuthErrorMessage = (err: any) => {
//     const code = err?.code || "";
//     const message = (err?.message || "").toLowerCase();

//     if (code.includes("weak-password") || message.includes("weak password")) {
//       return "Password must be at least 6 characters.";
//     }
//     if (
//       code.includes("email-already-in-use") ||
//       message.includes("already in use")
//     ) {
//       return "An account with this email already exists.";
//     }
//     if (code.includes("invalid-email") || message.includes("invalid email")) {
//       return "Please enter a valid email address.";
//     }
//     if (
//       code.includes("user-not-found") ||
//       code.includes("wrong-password") ||
//       message.includes("user not found") ||
//       message.includes("wrong password")
//     ) {
//       return "Incorrect email or password.";
//     }
//     if (
//       code.includes("too-many-requests") ||
//       message.includes("too many requests")
//     ) {
//       return "Too many attempts. Please wait a moment and try again.";
//     }
//     return (
//       err?.message || "Authentication failed. Please check your credentials."
//     );
//   };

//   const handleSubmit = async (e: React.FormEvent) => {
//     e.preventDefault();
//     if (isSignup && !isConsentChecked) {
//       setError("Please agree to the Privacy Policy to continue.");
//       return;
//     }
//     setIsLoading(true);
//     setError(null);
//     try {
//       if (isSignup) {
//         await signup(name, email, password, phone, role, {
//           shareLocationWithGuardians: consentLocation,
//           shareContactsWithGuardians: consentContacts,
//           shareAiConversations: consentAiChat,
//         });
//       } else {
//         await login(email, password);
//       }
//     } catch (err: any) {
//       setError(getFriendlyAuthErrorMessage(err));
//     } finally {
//       setIsLoading(false);
//     }
//   };

//   const handleForgotSubmit = async (e: React.FormEvent) => {
//     e.preventDefault();
//     setIsLoading(true);
//     setError(null);
//     try {
//       await resetPassword(email);
//       setForgotSent(true);
//     } catch (err: any) {
//       setError(getFriendlyAuthErrorMessage(err));
//     } finally {
//       setIsLoading(false);
//     }
//   };

//   return (
//     <div className="min-h-screen relative overflow-hidden flex items-center justify-center p-4 text-primary bg-[#04070b]">
//       {/* Igloo.inc-style ice crystal / aurora WebGL background */}
//       <IglooBackground />

//       {/* STAGE 1 — Splash: logo assembles full-screen from scattered particles */}
//       {stage === "intro" && (
//         <div
//           className={`absolute inset-0 z-20 flex flex-col items-center justify-center gap-4 transition-opacity duration-700 ease-out ${
//             introFadingOut ? "opacity-0" : "opacity-100"
//           }`}
//         >
//           {/*
//             src points at the logo file in your public/ folder.
//             Update this path if your logo isn't named icon-192.png.
//           */}
//           <LogoParticleReveal
//             src="/guardianai-logo.png"
//             size={360}
//             sampleResolution={300}
//             pointSize={6.8}
//             duration={15}
//             startDelay={0.15}
//             onComplete={handleLogoFormed}
//           />
//           <div className="relative flex flex-col items-center">
//             <div
//               className="guardian-glow pointer-events-none absolute -inset-x-24 -inset-y-12 -z-10 rounded-full blur-3xl"
//               aria-hidden="true"
//             />
//             <span className="guardian-kicker mb-2 text-[10px] font-semibold uppercase tracking-[0.35em] text-accent/80">
//               Securing Your Circle
//             </span>
//             <h1
//               className="relative text-3xl font-black tracking-tight text-primary"
//               aria-label="GuardianAI 360"
//             >
//               <span
//                 className="inline-flex flex-wrap items-center justify-center"
//                 style={{ perspective: "420px" }}
//               >
//                 {"GuardianAI".split("").map((ch, i) => (
//                   <span
//                     key={`ga-${i}`}
//                     className="guardian-letter inline-block"
//                     style={{ animationDelay: `${2.0 + i * 0.035}s` }}
//                   >
//                     {ch}
//                   </span>
//                 ))}
//                 <span className="inline-block w-1.5" aria-hidden="true" />
//                 {"360".split("").map((ch, i) => (
//                   <span
//                     key={`gn-${i}`}
//                     className="guardian-letter inline-block text-accent"
//                     style={{ animationDelay: `${2.0 + (11 + i) * 0.035}s` }}
//                   >
//                     {ch}
//                   </span>
//                 ))}
//               </span>
//               <span
//                 className="guardian-underline absolute left-1/2 -bottom-2 h-0.5 w-0 -translate-x-1/2 rounded-full bg-linear-to-r from-transparent via-accent to-transparent"
//                 aria-hidden="true"
//               />
//             </h1>
//           </div>
//           <style>{`
//             .guardian-kicker {
//               opacity: 0;
//               transform: translateY(6px);
//               animation: guardianKickerIn 0.6s cubic-bezier(0.16, 1, 0.3, 1) 1.7s forwards;
//             }
//             @keyframes guardianKickerIn {
//               0% { opacity: 0; transform: translateY(6px); }
//               100% { opacity: 1; transform: translateY(0); }
//             }
//             .guardian-glow {
//               background: radial-gradient(circle, rgba(45, 212, 191, 0.32), rgba(45, 212, 191, 0) 70%);
//               opacity: 0;
//               transform: scale(0.6);
//               animation:
//                 guardianGlowIn 1s ease-out 1.75s forwards,
//                 guardianGlowPulse 2.4s ease-in-out 2.75s infinite;
//             }
//             @keyframes guardianGlowIn {
//               0% { opacity: 0; transform: scale(0.6); }
//               100% { opacity: 1; transform: scale(1); }
//             }
//             @keyframes guardianGlowPulse {
//               0%, 100% { opacity: 0.65; }
//               50% { opacity: 1; }
//             }
//             .guardian-letter {
//               opacity: 0;
//               display: inline-block;
//               transform-origin: 50% 100%;
//               transform: perspective(420px) rotateX(65deg) translateY(12px);
//               filter: blur(7px);
//               animation: guardianLetterIn 0.7s cubic-bezier(0.16, 1, 0.3, 1) forwards;
//               will-change: transform, opacity, filter;
//             }
//             @keyframes guardianLetterIn {
//               0% {
//                 opacity: 0;
//                 transform: perspective(420px) rotateX(65deg) translateY(12px);
//                 filter: blur(7px) drop-shadow(0 0 0px currentColor);
//               }
//               55% {
//                 opacity: 1;
//                 filter: blur(0px) drop-shadow(0 0 12px currentColor);
//               }
//               100% {
//                 opacity: 1;
//                 transform: perspective(420px) rotateX(0deg) translateY(0);
//                 filter: blur(0px) drop-shadow(0 0 0px currentColor);
//               }
//             }
//             .guardian-underline {
//               box-shadow: 0 0 14px 1px rgba(45, 212, 191, 0.5);
//               animation: guardianUnderlineIn 1s cubic-bezier(0.16, 1, 0.3, 1) 5.6s forwards;
//             }
//             @keyframes guardianUnderlineIn {
//               0% {
//                 width: 0%;
//                 opacity: 0;
//               }
//               40% {
//                 opacity: 1;
//               }
//               100% {
//                 width: 68%;
//                 opacity: 0.85;
//               }
//             }
//           `}</style>
//         </div>
//       )}

//       {/* STAGE 2 — Login card fades/slides in after the splash hands off */}
//       {stage === "login" && (
//         <div
//           className={`w-full max-w-md bg-surface/95 backdrop-blur-xl border border-white/10 rounded-3xl p-8 shadow-[0_20px_60px_-15px_rgba(0,0,0,0.5)] relative z-10 transition-all duration-700 ease-out ${
//             cardVisible
//               ? "opacity-100 translate-y-0"
//               : "opacity-0 translate-y-6"
//           }`}
//         >
//           {/* Brand Header */}
//           <div className="flex flex-col items-center text-center mb-8">
//             <div className="guardian-icon-login relative mb-3">
//               <div
//                 className="guardian-icon-glow-login pointer-events-none absolute inset-0 -z-10 rounded-full blur-2xl"
//                 aria-hidden="true"
//               />
//               <img
//                 src="/icon-192.png"
//                 alt="GuardianAI 360 Logo"
//                 className="relative z-10 w-16 h-16 object-contain"
//               />
//             </div>
//             <h1
//               className="relative text-2xl font-black tracking-tight text-primary"
//               aria-label="GuardianAI 360"
//             >
//               <span
//                 className="inline-flex flex-wrap items-center justify-center"
//                 style={{ perspective: "380px" }}
//               >
//                 {"GuardianAI".split("").map((ch, i) => (
//                   <span
//                     key={`lga-${i}`}
//                     className="guardian-letter-login inline-block"
//                     style={{ animationDelay: `${0.15 + i * 0.04}s` }}
//                   >
//                     {ch}
//                   </span>
//                 ))}
//                 <span className="inline-block w-1.5" aria-hidden="true" />
//                 {"360".split("").map((ch, i) => (
//                   <span
//                     key={`lgn-${i}`}
//                     className="guardian-letter-login inline-block text-accent"
//                     style={{ animationDelay: `${0.15 + (11 + i) * 0.04}s` }}
//                   >
//                     {ch}
//                   </span>
//                 ))}
//               </span>
//               <span
//                 className="guardian-underline-login absolute left-1/2 -bottom-2 h-0.5 w-0 -translate-x-1/2 rounded-full bg-linear-to-r from-transparent via-accent to-transparent"
//                 aria-hidden="true"
//               />
//             </h1>
//             <style>{`
//               .guardian-icon-login {
//                 opacity: 0;
//                 transform: scale(0.85);
//                 animation: guardianIconLoginIn 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards;
//               }
//               @keyframes guardianIconLoginIn {
//                 0% { opacity: 0; transform: scale(0.85); }
//                 100% { opacity: 1; transform: scale(1); }
//               }
//               .guardian-icon-glow-login {
//                 background: radial-gradient(circle, rgba(45, 212, 191, 0.35), rgba(45, 212, 191, 0) 70%);
//                 opacity: 0;
//                 animation:
//                   guardianIconGlowLoginIn 1s ease-out 0.2s forwards,
//                   guardianIconGlowLoginPulse 3s ease-in-out 1.2s infinite;
//               }
//               @keyframes guardianIconGlowLoginIn {
//                 0% { opacity: 0; }
//                 100% { opacity: 1; }
//               }
//               @keyframes guardianIconGlowLoginPulse {
//                 0%, 100% { opacity: 0.6; }
//                 50% { opacity: 1; }
//               }
//               .guardian-letter-login {
//                 opacity: 0;
//                 display: inline-block;
//                 transform-origin: 50% 100%;
//                 transform: perspective(380px) rotateX(55deg) translateY(10px);
//                 filter: blur(5px);
//                 animation: guardianLetterLoginIn 0.55s cubic-bezier(0.16, 1, 0.3, 1) forwards;
//                 will-change: transform, opacity, filter;
//               }
//               @keyframes guardianLetterLoginIn {
//                 0% {
//                   opacity: 0;
//                   transform: perspective(380px) rotateX(55deg) translateY(10px);
//                   filter: blur(5px) drop-shadow(0 0 0px currentColor);
//                 }
//                 55% {
//                   opacity: 1;
//                   filter: blur(0px) drop-shadow(0 0 8px currentColor);
//                 }
//                 100% {
//                   opacity: 1;
//                   transform: perspective(380px) rotateX(0deg) translateY(0);
//                   filter: blur(0px) drop-shadow(0 0 0px currentColor);
//                 }
//               }
//               .guardian-underline-login {
//                 box-shadow: 0 0 12px 1px rgba(45, 212, 191, 0.45);
//                 animation: guardianUnderlineLoginIn 0.7s cubic-bezier(0.16, 1, 0.3, 1) 0.75s forwards;
//               }
//               @keyframes guardianUnderlineLoginIn {
//                 0% {
//                   width: 0%;
//                   opacity: 0;
//                 }
//                 40% {
//                   opacity: 1;
//                 }
//                 100% {
//                   width: 58%;
//                   opacity: 0.8;
//                 }
//               }
//               .guardian-tagline-login {
//                 opacity: 0;
//                 transform: translateY(6px);
//                 animation: guardianTaglineLoginIn 0.7s cubic-bezier(0.16, 1, 0.3, 1) 0.95s forwards;
//               }
//               @keyframes guardianTaglineLoginIn {
//                 0% { opacity: 0; transform: translateY(6px); }
//                 100% { opacity: 1; transform: translateY(0); }
//               }
//             `}</style>
//             <p className="guardian-tagline-login text-xs text-text-muted mt-1 tracking-wide">
//               AI-Powered Family Safety Platform for Women & Children
//             </p>
//           </div>

//           {isForgot ? (
//             /* FORGOT PASSWORD FORM */
//             <form onSubmit={handleForgotSubmit} className="space-y-4">
//               <h2 className="text-lg font-bold text-center text-primary">
//                 Reset Account Password
//               </h2>
//               <p className="text-xs text-text-muted text-center mb-4">
//                 Enter your registered email address to receive a secure password
//                 reset link.
//               </p>

//               {forgotSent ? (
//                 <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs text-center space-y-2">
//                   <CheckCircle2 className="w-6 h-6 mx-auto text-emerald-600" />
//                   <p className="font-semibold">Reset Link Dispatched!</p>
//                   <p className="text-[11px] text-emerald-700">
//                     Please check your inbox for instructions to reset your
//                     password.
//                   </p>
//                   <button
//                     type="button"
//                     onClick={() => setIsForgot(false)}
//                     className="mt-2 text-xs font-bold text-emerald-800 underline"
//                   >
//                     Return to Login
//                   </button>
//                 </div>
//               ) : (
//                 <>
//                   <div>
//                     <label className="block text-xs font-semibold text-primary mb-1">
//                       Email Address
//                     </label>
//                     <div className="relative">
//                       <Mail className="absolute left-3 top-3 w-4 h-4 text-text-muted" />
//                       <input
//                         type="email"
//                         required
//                         value={email}
//                         onChange={(e) => {
//                           setError(null);
//                           setEmail(e.target.value);
//                         }}
//                         placeholder="user@example.com"
//                         className="w-full pl-9 pr-4 py-2.5 bg-surface-hover border border-default rounded-xl text-xs text-primary placeholder-text-muted focus:outline-none focus:border-accent"
//                       />
//                     </div>
//                   </div>

//                   {error && (
//                     <div className="rounded-2xl border border-emergency/40 bg-emergency/10 p-3 text-emergency text-xs font-semibold">
//                       {error}
//                     </div>
//                   )}

//                   <button
//                     type="submit"
//                     disabled={isLoading}
//                     className="w-full py-3 font-bold text-on-accent bg-accent hover:bg-accent-hover rounded-xl shadow-lg transition disabled:opacity-60 disabled:cursor-not-allowed"
//                   >
//                     {isLoading ? "Sending..." : "Send Reset Link"}
//                   </button>

//                   <button
//                     type="button"
//                     onClick={() => {
//                       setIsForgot(false);
//                       setError(null);
//                     }}
//                     className="w-full text-center text-xs text-text-muted hover:text-primary"
//                   >
//                     Back to Sign In
//                   </button>
//                 </>
//               )}
//             </form>
//           ) : (
//             /* LOGIN & SIGNUP FORM */
//             <form onSubmit={handleSubmit} className="space-y-4">
//               {/* Role Selection Tabs */}
//               <div>
//                 <label className="block text-xs font-semibold text-primary mb-1.5">
//                   Select Safety Profile Role:
//                 </label>
//                 <div className="grid grid-cols-3 gap-2">
//                   {(["Woman", "Parent", "Child"] as UserRole[]).map((r) => (
//                     <button
//                       type="button"
//                       key={r}
//                       onClick={() => setRole(r)}
//                       className={`py-2 px-2 text-xs font-bold rounded-xl border text-center transition ${
//                         role === r
//                           ? "bg-accent text-on-accent border-accent shadow-md"
//                           : "bg-surface-hover text-muted border-default hover:text-primary"
//                       }`}
//                     >
//                       {r}
//                     </button>
//                   ))}
//                 </div>
//               </div>

//               {error && (
//                 <div className="rounded-2xl border border-emergency/40 bg-emergency/10 p-3 text-emergency text-xs font-semibold">
//                   {error}
//                 </div>
//               )}

//               {isSignup && (
//                 <>
//                   <div>
//                     <label className="block text-xs font-semibold text-primary mb-1">
//                       Full Name
//                     </label>
//                     <div className="relative">
//                       <User className="absolute left-3 top-3 w-4 h-4 text-text-muted" />
//                       <input
//                         type="text"
//                         required
//                         value={name}
//                         onChange={(e) => {
//                           setError(null);
//                           setName(e.target.value);
//                         }}
//                         placeholder="Name"
//                         className="w-full pl-9 pr-4 py-2.5 bg-surface-hover border border-default rounded-xl text-xs text-primary placeholder-text-muted focus:outline-none focus:border-accent"
//                       />
//                     </div>
//                   </div>

//                   <div>
//                     <label className="block text-xs font-semibold text-primary mb-1">
//                       Phone Number
//                     </label>
//                     <div className="relative">
//                       <Phone className="absolute left-3 top-3 w-4 h-4 text-text-muted" />
//                       <input
//                         type="tel"
//                         required
//                         value={phone}
//                         onChange={(e) => {
//                           setError(null);
//                           setPhone(e.target.value);
//                         }}
//                         placeholder="+92 300 1234567"
//                         className="w-full pl-9 pr-4 py-2.5 bg-surface-hover border border-default rounded-xl text-xs text-primary placeholder-text-muted focus:outline-none focus:border-accent"
//                       />
//                     </div>
//                   </div>
//                 </>
//               )}

//               <div>
//                 <label className="block text-xs font-semibold text-primary mb-1">
//                   Email Address
//                 </label>
//                 <div className="relative">
//                   <Mail className="absolute left-3 top-3 w-4 h-4 text-text-muted" />
//                   <input
//                     type="email"
//                     required
//                     value={email}
//                     onChange={(e) => {
//                       setError(null);
//                       setEmail(e.target.value);
//                     }}
//                     placeholder="user@example.com"
//                     className="w-full pl-9 pr-4 py-2.5 bg-surface-hover border border-default rounded-xl text-xs text-primary placeholder-text-muted focus:outline-none focus:border-accent"
//                   />
//                 </div>
//               </div>

//               <div>
//                 <div className="flex justify-between items-center mb-1">
//                   <label className="text-xs font-semibold text-primary">
//                     Password
//                   </label>
//                   {!isSignup && (
//                     <button
//                       type="button"
//                       onClick={() => {
//                         setIsForgot(true);
//                         setError(null);
//                       }}
//                       className="text-[11px] text-accent hover:underline"
//                     >
//                       Forgot Password?
//                     </button>
//                   )}
//                 </div>
//                 <div className="relative">
//                   <Lock className="absolute left-3 top-3 w-4 h-4 text-text-muted" />
//                   <input
//                     type={showPassword ? "text" : "password"}
//                     required
//                     value={password}
//                     onChange={(e) => {
//                       setError(null);
//                       setPassword(e.target.value);
//                     }}
//                     placeholder="••••••••"
//                     className="w-full pl-9 pr-10 py-2.5 bg-surface-hover border border-default rounded-xl text-xs text-primary placeholder-text-muted focus:outline-none focus:border-accent"
//                   />
//                   <button
//                     type="button"
//                     onClick={() => setShowPassword(!showPassword)}
//                     className="absolute right-3 top-3 text-text-muted hover:text-primary focus:outline-none transition-colors"
//                   >
//                     {showPassword ? (
//                       <EyeOff className="w-4 h-4" />
//                     ) : (
//                       <Eye className="w-4 h-4" />
//                     )}
//                   </button>
//                 </div>
//               </div>

//               {isSignup && (
//                 <div className="mt-4 space-y-3">
//                   {/* Master consent — required */}
//                   <div className="flex items-start gap-2 text-[10px] text-text-muted">
//                     <input
//                       type="checkbox"
//                       checked={isConsentChecked}
//                       onChange={(e) => setIsConsentChecked(e.target.checked)}
//                       className="mt-0.5 rounded border-default text-accent focus:ring-accent"
//                     />
//                     <span>
//                       I have read and agree to the{" "}
//                       <button
//                         type="button"
//                         onClick={() => setIsPrivacyModalOpen(true)}
//                         className="font-bold text-accent hover:underline"
//                       >
//                         Privacy Policy
//                       </button>
//                       .
//                     </span>
//                   </div>

//                   {/* Granular per-category consent */}
//                   <div className="rounded-2xl border border-default bg-surface-hover p-3 space-y-2.5">
//                     <div className="flex items-center justify-between">
//                       <div className="text-[10px] font-bold uppercase tracking-wider text-primary">
//                         Granular Data Permissions
//                       </div>
//                       <span className="text-[9px] text-text-muted">
//                         Location is required
//                       </span>
//                     </div>

//                     <ConsentRow
//                       icon={<MapPin className="w-3.5 h-3.5" />}
//                       color="text-emergency"
//                       title="Location tracking (GPS) — required"
//                       description="Real-time coordinates shared with your linked family members for safe-zone monitoring and emergency dispatch."
//                       checked={consentLocation}
//                       onChange={(v) => {
//                         if (!v) {
//                           setError(
//                             "Location tracking is required — GuardianAI cannot function without GPS. " +
//                               "Without it, SOS dispatch, safe-zone alerts, and live guardian tracking will not work.",
//                           );
//                           setConsentLocation(true);
//                           return;
//                         }
//                         setError(null);
//                         setConsentLocation(true);
//                       }}
//                       required
//                       locked
//                     />

//                     <ConsentRow
//                       icon={<Users className="w-3.5 h-3.5" />}
//                       color="text-accent"
//                       title="Emergency contacts access — optional"
//                       description="Names and phone numbers of your saved trusted contacts shared with linked guardians during an emergency. You can change this in Settings later."
//                       checked={consentContacts}
//                       onChange={setConsentContacts}
//                     />

//                     <ConsentRow
//                       icon={<BotMessageSquare className="w-3.5 h-3.5" />}
//                       color="text-amber-600"
//                       title="AI chat data (Gemini) — optional"
//                       description="Conversations with the GuardianAI assistant are sent to Google's Gemini AI to generate safety advice. Declining this disables the AI chat and risk-assessment features only — SOS, geofencing, and contact alerts still work."
//                       checked={consentAiChat}
//                       onChange={setConsentAiChat}
//                     />
//                   </div>
//                 </div>
//               )}

//               <button
//                 type="submit"
//                 disabled={isLoading}
//                 className="w-full py-3 font-bold text-on-accent bg-accent hover:bg-accent-hover rounded-xl shadow-lg transition flex items-center justify-center gap-2 mt-2 disabled:opacity-60 disabled:cursor-not-allowed"
//               >
//                 <span>
//                   {isLoading
//                     ? "Please wait..."
//                     : isSignup
//                       ? "Create Guardian Account"
//                       : "Sign In to GuardianAI"}
//                 </span>
//                 {!isLoading && <ArrowRight className="w-4 h-4" />}
//               </button>

//               <div className="pt-2 text-center text-xs text-text-muted">
//                 {isSignup ? "Already registered?" : "Don't have an account?"}{" "}
//                 <button
//                   type="button"
//                   onClick={() => {
//                     const nextSignup = !isSignup;
//                     setIsSignup(nextSignup);
//                     clearAuthFields();
//                     setIsForgot(false);
//                   }}
//                   className="font-bold text-accent underline ml-1"
//                 >
//                   {isSignup ? "Sign In" : "Register Profile"}
//                 </button>
//               </div>

//               {/* Quick Demo Login Preset */}
//             </form>
//           )}
//         </div>
//       )}
//     </div>
//   );
// };

// /**
//  * Reusable per-row consent toggle used inside the granular consent block on
//  * the signup form. Kept private to this file (not exported).
//  *
//  * Props:
//  *   - required: marks the row as a hard requirement (visual badge + label)
//  *   - locked:   renders the switch as disabled/on and ignores clicks
//  */
// const ConsentRow: React.FC<{
//   icon: React.ReactNode;
//   color: string;
//   title: string;
//   description: string;
//   checked: boolean;
//   onChange: (checked: boolean) => void;
//   required?: boolean;
//   locked?: boolean;
// }> = ({
//   icon,
//   color,
//   title,
//   description,
//   checked,
//   onChange,
//   required,
//   locked,
// }) => {
//   return (
//     <div className="flex items-start gap-2.5">
//       <div
//         className={`mt-0.5 p-1.5 rounded-lg bg-surface border border-default ${color}`}
//       >
//         {icon}
//       </div>
//       <div className="flex-1 min-w-0">
//         <div className="text-[11px] font-bold text-primary flex items-center gap-1.5 flex-wrap">
//           <span>{title}</span>
//           {required && (
//             <span className="px-1.5 py-0.5 rounded text-[8px] font-extrabold uppercase tracking-wider bg-emergency/10 text-emergency border border-emergency/20">
//               Required
//             </span>
//           )}
//         </div>
//         <div className="text-[10px] text-text-muted leading-snug">
//           {description}
//         </div>
//       </div>
//       <button
//         type="button"
//         role="switch"
//         aria-checked={checked}
//         aria-disabled={locked}
//         onClick={() => {
//           if (locked) return;
//           onChange(!checked);
//         }}
//         className={`shrink-0 w-9 h-5 rounded-full transition-colors flex items-center px-0.5 ${
//           checked ? "bg-accent" : "bg-border"
//         } ${locked ? "opacity-70 cursor-not-allowed" : ""}`}
//       >
//         <div
//           className={`w-4 h-4 rounded-full bg-white transition-transform ${
//             checked ? "translate-x-4" : "translate-x-0"
//           }`}
//         />
//       </button>
//     </div>
//   );
// };

// export default AuthScreen;

// import React, { useState, useEffect } from "react";
// import {
//   Lock,
//   Mail,
//   User,
//   Phone,
//   Fingerprint,
//   ArrowRight,
//   CheckCircle2,
//   Eye,
//   EyeOff,
//   MapPin,
//   Users,
//   BotMessageSquare,
// } from "lucide-react";
// import { useApp } from "../../context/AppState";
// import { UserRole } from "../../types";
// import { IglooBackground } from "../../components/ui/IglooBackground";
// import LogoParticleReveal from "../../components/ui/LogoParticleReveal";

// export const AuthScreen: React.FC = () => {
//   const { t } = useTranslation();
//   const { login, signup, resetPassword, setIsPrivacyModalOpen } = useApp();

//   const [isSignup, setIsSignup] = useState<boolean>(false);
//   const [isForgot, setIsForgot] = useState<boolean>(false);
//   const [forgotSent, setForgotSent] = useState<boolean>(false);
//   const [isLoading, setIsLoading] = useState<boolean>(false);
//   const [error, setError] = useState<string | null>(null);

//   const [showPassword, setShowPassword] = useState<boolean>(false);

//   const [name, setName] = useState("");
//   const [email, setEmail] = useState("");
//   const [phone, setPhone] = useState("");
//   const [password, setPassword] = useState("");
//   const [role, setRole] = useState<UserRole>("Woman");
//   const [isConsentChecked, setIsConsentChecked] = useState(false);

//   const [consentLocation, setConsentLocation] = useState(true);
//   const [consentContacts, setConsentContacts] = useState(true);
//   const [consentAiChat, setConsentAiChat] = useState(true);

//   const [stage, setStage] = useState<"intro" | "login">("intro");
//   const [introFadingOut, setIntroFadingOut] = useState(false);
//   const [cardVisible, setCardVisible] = useState(false);

//   const handleLogoFormed = () => {
//     setTimeout(() => {
//       setIntroFadingOut(true);
//       setTimeout(() => setStage("login"), 700);
//     }, 500);
//   };

//   // ✅ NEW: Touch/Click anywhere to skip intro
//   const handleSkipIntro = () => {
//     if (introFadingOut) return;
//     setIntroFadingOut(true);
//     setTimeout(() => setStage("login"), 700);
//   };

//   useEffect(() => {
//     if (stage === "login") {
//       const id = requestAnimationFrame(() => setCardVisible(true));
//       return () => cancelAnimationFrame(id);
//     }
//   }, [stage]);

//   const clearAuthFields = () => {
//     setName("");
//     setEmail("");
//     setPhone("");
//     setPassword("");
//     setRole("Woman");
//     setError(null);
//     setForgotSent(false);
//     setIsConsentChecked(false);
//     setConsentLocation(true);
//     setConsentContacts(true);
//     setConsentAiChat(true);
//   };

//   const getFriendlyAuthErrorMessage = (err: any) => {
//     const code = err?.code || "";
//     const message = (err?.message || "").toLowerCase();

//     if (code.includes("weak-password") || message.includes("weak password")) {
//       return "Password must be at least 6 characters.";
//     }
//     if (code.includes("email-already-in-use") || message.includes("already in use")) {
//       return "An account with this email already exists.";
//     }
//     if (code.includes("invalid-email") || message.includes("invalid email")) {
//       return "Please enter a valid email address.";
//     }
//     if (code.includes("user-not-found") || code.includes("wrong-password") || message.includes("user not found") || message.includes("wrong password")) {
//       return "Incorrect email or password.";
//     }
//     if (code.includes("too-many-requests") || message.includes("too many requests")) {
//       return "Too many attempts. Please wait a moment and try again.";
//     }
//     return err?.message || "Authentication failed. Please check your credentials.";
//   };

//   const handleSubmit = async (e: React.FormEvent) => {
//     e.preventDefault();
//     if (isSignup && !isConsentChecked) {
//       setError("Please agree to the Privacy Policy to continue.");
//       return;
//     }
//     setIsLoading(true);
//     setError(null);
//     try {
//       if (isSignup) {
//         await signup(name, email, password, phone, role, {
//           shareLocationWithGuardians: consentLocation,
//           shareContactsWithGuardians: consentContacts,
//           shareAiConversations: consentAiChat,
//         });
//       } else {
//         await login(email, password);
//       }
//     } catch (err: any) {
//       setError(getFriendlyAuthErrorMessage(err));
//     } finally {
//       setIsLoading(false);
//     }
//   };

//   const handleForgotSubmit = async (e: React.FormEvent) => {
//     e.preventDefault();
//     setIsLoading(true);
//     setError(null);
//     try {
//       await resetPassword(email);
//       setForgotSent(true);
//     } catch (err: any) {
//       setError(getFriendlyAuthErrorMessage(err));
//     } finally {
//       setIsLoading(false);
//     }
//   };

//   return (
//     <div className="min-h-screen relative overflow-hidden flex items-center justify-center p-4 text-primary bg-[#04070b]">
//       <IglooBackground />

//       {/* STAGE 1 — Splash: logo assembles full-screen from scattered particles */}
//       {stage === "intro" && (
//         <div
//           // ✅ ADDED: onClick, onTouchStart, and cursor-pointer for skip functionality
//           onClick={handleSkipIntro}
//           onTouchStart={handleSkipIntro}
//           className={`absolute inset-0 z-30 flex flex-col items-center justify-center gap-4 transition-opacity duration-700 ease-out cursor-pointer ${
//             introFadingOut ? "opacity-0 pointer-events-none" : "opacity-100"
//           }`}
//         >
//           <LogoParticleReveal
//             src="/guardianai-logo.png"
//             size={360}
//             sampleResolution={300}
//             pointSize={6.8}
//             duration={15}
//             startDelay={0.15}
//             onComplete={handleLogoFormed}
//           />

//           {/* Added pointer-events-none to children so the click passes through to the parent div */}
//           <div className="relative flex flex-col items-center pointer-events-none">
//             <div
//               className="guardian-glow pointer-events-none absolute -inset-x-24 -inset-y-12 -z-10 rounded-full blur-3xl"
//               aria-hidden="true"
//             />
//             <span className="guardian-kicker mb-2 text-[10px] font-semibold uppercase tracking-[0.35em] text-accent/80">
//               Securing Your Circle
//             </span>
//             <h1
//               className="relative text-3xl font-black tracking-tight text-primary"
//               aria-label="GuardianAI 360"
//             >
//               <span
//                 className="inline-flex flex-wrap items-center justify-center"
//                 style={{ perspective: "420px" }}
//               >
//                 {"GuardianAI".split("").map((ch, i) => (
//                   <span
//                     key={`ga-${i}`}
//                     className="guardian-letter inline-block"
//                     style={{ animationDelay: `${2.0 + i * 0.035}s` }}
//                   >
//                     {ch}
//                   </span>
//                 ))}
//                 <span className="inline-block w-1.5" aria-hidden="true" />
//                 {"360".split("").map((ch, i) => (
//                   <span
//                     key={`gn-${i}`}
//                     className="guardian-letter inline-block text-accent"
//                     style={{ animationDelay: `${2.0 + (11 + i) * 0.035}s` }}
//                   >
//                     {ch}
//                   </span>
//                 ))}
//               </span>
//               <span
//                 className="guardian-underline absolute left-1/2 -bottom-2 h-0.5 w-0 -translate-x-1/2 rounded-full bg-gradient-to-r from-transparent via-accent to-transparent"
//                 aria-hidden="true"
//               />
//             </h1>
// {/*
//             /* Subtle hint for user (pointer-events-auto so it doesn't block clicks but is visible) */ }
//             <p className="mt-8 text-[11px] text-text-muted/60 animate-pulse pointer-events-auto">
//               Tap or click anywhere to continue
//             </p>
//           </div>

//           <style>{`
//             .guardian-kicker {
//               opacity: 0;
//               transform: translateY(6px);
//               animation: guardianKickerIn 0.6s cubic-bezier(0.16, 1, 0.3, 1) 1.7s forwards;
//             }
//             @keyframes guardianKickerIn {
//               0% { opacity: 0; transform: translateY(6px); }
//               100% { opacity: 1; transform: translateY(0); }
//             }
//             .guardian-glow {
//               background: radial-gradient(circle, rgba(45, 212, 191, 0.32), rgba(45, 212, 191, 0) 70%);
//               opacity: 0;
//               transform: scale(0.6);
//               animation:
//                 guardianGlowIn 1s ease-out 1.75s forwards,
//                 guardianGlowPulse 2.4s ease-in-out 2.75s infinite;
//             }
//             @keyframes guardianGlowIn {
//               0% { opacity: 0; transform: scale(0.6); }
//               100% { opacity: 1; transform: scale(1); }
//             }
//             @keyframes guardianGlowPulse {
//               0%, 100% { opacity: 0.65; }
//               50% { opacity: 1; }
//             }
//             .guardian-letter {
//               opacity: 0;
//               display: inline-block;
//               transform-origin: 50% 100%;
//               transform: perspective(420px) rotateX(65deg) translateY(12px);
//               filter: blur(7px);
//               animation: guardianLetterIn 0.7s cubic-bezier(0.16, 1, 0.3, 1) forwards;
//               will-change: transform, opacity, filter;
//             }
//             @keyframes guardianLetterIn {
//               0% {
//                 opacity: 0;
//                 transform: perspective(420px) rotateX(65deg) translateY(12px);
//                 filter: blur(7px) drop-shadow(0 0 0px currentColor);
//               }
//               55% {
//                 opacity: 1;
//                 filter: blur(0px) drop-shadow(0 0 12px currentColor);
//               }
//               100% {
//                 opacity: 1;
//                 transform: perspective(420px) rotateX(0deg) translateY(0);
//                 filter: blur(0px) drop-shadow(0 0 0px currentColor);
//               }
//             }
//             .guardian-underline {
//               box-shadow: 0 0 14px 1px rgba(45, 212, 191, 0.5);
//               animation: guardianUnderlineIn 1s cubic-bezier(0.16, 1, 0.3, 1) 5.6s forwards;
//             }
//             @keyframes guardianUnderlineIn {
//               0% { width: 0%; opacity: 0; }
//               40% { opacity: 1; }
//               100% { width: 68%; opacity: 0.85; }
//             }
//           `}</style>
//         </div>
//       )}

//       {/* STAGE 2 — Login card fades/slides in after the splash hands off */}
//       {stage === "login" && (
//         <div
//           className={`w-full max-w-md bg-surface/95 backdrop-blur-xl border border-white/10 rounded-3xl p-8 shadow-[0_20px_60px_-15px_rgba(0,0,0,0.5)] relative z-10 transition-all duration-700 ease-out ${
//             cardVisible
//               ? "opacity-100 translate-y-0"
//               : "opacity-0 translate-y-6"
//           }`}
//         >
//           {/* Brand Header */}
//           <div className="flex flex-col items-center text-center mb-8">
//             <div className="guardian-icon-login relative mb-3">
//               <div
//                 className="guardian-icon-glow-login pointer-events-none absolute inset-0 -z-10 rounded-full blur-2xl"
//                 aria-hidden="true"
//               />
//               <img
//                 src="/icon-192.png"
//                 alt="GuardianAI 360 Logo"
//                 className="relative z-10 w-16 h-16 object-contain"
//               />
//             </div>
//             <h1
//               className="relative text-2xl font-black tracking-tight text-primary"
//               aria-label="GuardianAI 360"
//             >
//               <span
//                 className="inline-flex flex-wrap items-center justify-center"
//                 style={{ perspective: "380px" }}
//               >
//                 {"GuardianAI".split("").map((ch, i) => (
//                   <span
//                     key={`lga-${i}`}
//                     className="guardian-letter-login inline-block"
//                     style={{ animationDelay: `${0.15 + i * 0.04}s` }}
//                   >
//                     {ch}
//                   </span>
//                 ))}
//                 <span className="inline-block w-1.5" aria-hidden="true" />
//                 {"360".split("").map((ch, i) => (
//                   <span
//                     key={`lgn-${i}`}
//                     className="guardian-letter-login inline-block text-accent"
//                     style={{ animationDelay: `${0.15 + (11 + i) * 0.04}s` }}
//                   >
//                     {ch}
//                   </span>
//                 ))}
//               </span>
//               <span
//                 className="guardian-underline-login absolute left-1/2 -bottom-2 h-0.5 w-0 -translate-x-1/2 rounded-full bg-gradient-to-r from-transparent via-accent to-transparent"
//                 aria-hidden="true"
//               />
//             </h1>
//             <style>{`
//               .guardian-icon-login {
//                 opacity: 0;
//                 transform: scale(0.85);
//                 animation: guardianIconLoginIn 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards;
//               }
//               @keyframes guardianIconLoginIn {
//                 0% { opacity: 0; transform: scale(0.85); }
//                 100% { opacity: 1; transform: scale(1); }
//               }
//               .guardian-icon-glow-login {
//                 background: radial-gradient(circle, rgba(45, 212, 191, 0.35), rgba(45, 212, 191, 0) 70%);
//                 opacity: 0;
//                 animation:
//                   guardianIconGlowLoginIn 1s ease-out 0.2s forwards,
//                   guardianIconGlowLoginPulse 3s ease-in-out 1.2s infinite;
//               }
//               @keyframes guardianIconGlowLoginIn {
//                 0% { opacity: 0; }
//                 100% { opacity: 1; }
//               }
//               @keyframes guardianIconGlowLoginPulse {
//                 0%, 100% { opacity: 0.6; }
//                 50% { opacity: 1; }
//               }
//               .guardian-letter-login {
//                 opacity: 0;
//                 display: inline-block;
//                 transform-origin: 50% 100%;
//                 transform: perspective(380px) rotateX(55deg) translateY(10px);
//                 filter: blur(5px);
//                 animation: guardianLetterLoginIn 0.55s cubic-bezier(0.16, 1, 0.3, 1) forwards;
//                 will-change: transform, opacity, filter;
//               }
//               @keyframes guardianLetterLoginIn {
//                 0% {
//                   opacity: 0;
//                   transform: perspective(380px) rotateX(55deg) translateY(10px);
//                   filter: blur(5px) drop-shadow(0 0 0px currentColor);
//                 }
//                 55% {
//                   opacity: 1;
//                   filter: blur(0px) drop-shadow(0 0 8px currentColor);
//                 }
//                 100% {
//                   opacity: 1;
//                   transform: perspective(380px) rotateX(0deg) translateY(0);
//                   filter: blur(0px) drop-shadow(0 0 0px currentColor);
//                 }
//               }
//               .guardian-underline-login {
//                 box-shadow: 0 0 12px 1px rgba(45, 212, 191, 0.45);
//                 animation: guardianUnderlineLoginIn 0.7s cubic-bezier(0.16, 1, 0.3, 1) 0.75s forwards;
//               }
//               @keyframes guardianUnderlineLoginIn {
//                 0% { width: 0%; opacity: 0; }
//                 40% { opacity: 1; }
//                 100% { width: 58%; opacity: 0.8; }
//               }
//               .guardian-tagline-login {
//                 opacity: 0;
//                 transform: translateY(6px);
//                 animation: guardianTaglineLoginIn 0.7s cubic-bezier(0.16, 1, 0.3, 1) 0.95s forwards;
//               }
//               @keyframes guardianTaglineLoginIn {
//                 0% { opacity: 0; transform: translateY(6px); }
//                 100% { opacity: 1; transform: translateY(0); }
//               }
//             `}</style>
//             <p className="guardian-tagline-login text-xs text-text-muted mt-1 tracking-wide">
//               AI-Powered Family Safety Platform for Women & Children
//             </p>
//           </div>

//           {isForgot ? (
//             <form onSubmit={handleForgotSubmit} className="space-y-4">
//               <h2 className="text-lg font-bold text-center text-primary">
//                 Reset Account Password
//               </h2>
//               <p className="text-xs text-text-muted text-center mb-4">
//                 Enter your registered email address to receive a secure password
//                 reset link.
//               </p>

//               {forgotSent ? (
//                 <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs text-center space-y-2">
//                   <CheckCircle2 className="w-6 h-6 mx-auto text-emerald-600" />
//                   <p className="font-semibold">Reset Link Dispatched!</p>
//                   <p className="text-[11px] text-emerald-700">
//                     Please check your inbox for instructions to reset your
//                     password.
//                   </p>
//                   <button
//                     type="button"
//                     onClick={() => setIsForgot(false)}
//                     className="mt-2 text-xs font-bold text-emerald-800 underline"
//                   >
//                     Return to Login
//                   </button>
//                 </div>
//               ) : (
//                 <>
//                   <div>
//                     <label className="block text-xs font-semibold text-primary mb-1">
//                       Email Address
//                     </label>
//                     <div className="relative">
//                       <Mail className="absolute left-3 top-3 w-4 h-4 text-text-muted" />
//                       <input
//                         type="email"
//                         required
//                         value={email}
//                         onChange={(e) => {
//                           setError(null);
//                           setEmail(e.target.value);
//                         }}
//                         placeholder="user@example.com"
//                         className="w-full pl-9 pr-4 py-2.5 bg-surface-hover border border-default rounded-xl text-xs text-primary placeholder-text-muted focus:outline-none focus:border-accent"
//                       />
//                     </div>
//                   </div>

//                   {error && (
//                     <div className="rounded-2xl border border-emergency/40 bg-emergency/10 p-3 text-emergency text-xs font-semibold">
//                       {error}
//                     </div>
//                   )}

//                   <button
//                     type="submit"
//                     disabled={isLoading}
//                     className="w-full py-3 font-bold text-on-accent bg-accent hover:bg-accent-hover rounded-xl shadow-lg transition disabled:opacity-60 disabled:cursor-not-allowed"
//                   >
//                     {isLoading ? "Sending..." : "Send Reset Link"}
//                   </button>

//                   <button
//                     type="button"
//                     onClick={() => {
//                       setIsForgot(false);
//                       setError(null);
//                     }}
//                     className="w-full text-center text-xs text-text-muted hover:text-primary"
//                   >
//                     Back to Sign In
//                   </button>
//                 </>
//               )}
//             </form>
//           ) : (
//             <form onSubmit={handleSubmit} className="space-y-4">
//               <div>
//                 <label className="block text-xs font-semibold text-primary mb-1.5">
//                   Select Safety Profile Role:
//                 </label>
//                 <div className="grid grid-cols-3 gap-2">
//                   {(["Woman", "Parent", "Child"] as UserRole[]).map((r) => (
//                     <button
//                       type="button"
//                       key={r}
//                       onClick={() => setRole(r)}
//                       className={`py-2 px-2 text-xs font-bold rounded-xl border text-center transition ${
//                         role === r
//                           ? "bg-accent text-on-accent border-accent shadow-md"
//                           : "bg-surface-hover text-muted border-default hover:text-primary"
//                       }`}
//                     >
//                       {r}
//                     </button>
//                   ))}
//                 </div>
//               </div>

//               {error && (
//                 <div className="rounded-2xl border border-emergency/40 bg-emergency/10 p-3 text-emergency text-xs font-semibold">
//                   {error}
//                 </div>
//               )}

//               {isSignup && (
//                 <>
//                   <div>
//                     <label className="block text-xs font-semibold text-primary mb-1">
//                       Full Name
//                     </label>
//                     <div className="relative">
//                       <User className="absolute left-3 top-3 w-4 h-4 text-text-muted" />
//                       <input
//                         type="text"
//                         required
//                         value={name}
//                         onChange={(e) => {
//                           setError(null);
//                           setName(e.target.value);
//                         }}
//                         placeholder="Name"
//                         className="w-full pl-9 pr-4 py-2.5 bg-surface-hover border border-default rounded-xl text-xs text-primary placeholder-text-muted focus:outline-none focus:border-accent"
//                       />
//                     </div>
//                   </div>

//                   <div>
//                     <label className="block text-xs font-semibold text-primary mb-1">
//                       Phone Number
//                     </label>
//                     <div className="relative">
//                       <Phone className="absolute left-3 top-3 w-4 h-4 text-text-muted" />
//                       <input
//                         type="tel"
//                         required
//                         value={phone}
//                         onChange={(e) => {
//                           setError(null);
//                           setPhone(e.target.value);
//                         }}
//                         placeholder="+92 300 1234567"
//                         className="w-full pl-9 pr-4 py-2.5 bg-surface-hover border border-default rounded-xl text-xs text-primary placeholder-text-muted focus:outline-none focus:border-accent"
//                       />
//                     </div>
//                   </div>
//                 </>
//               )}

//               <div>
//                 <label className="block text-xs font-semibold text-primary mb-1">
//                   Email Address
//                 </label>
//                 <div className="relative">
//                   <Mail className="absolute left-3 top-3 w-4 h-4 text-text-muted" />
//                   <input
//                     type="email"
//                     required
//                     value={email}
//                     onChange={(e) => {
//                       setError(null);
//                       setEmail(e.target.value);
//                     }}
//                     placeholder="user@example.com"
//                     className="w-full pl-9 pr-4 py-2.5 bg-surface-hover border border-default rounded-xl text-xs text-primary placeholder-text-muted focus:outline-none focus:border-accent"
//                   />
//                 </div>
//               </div>

//               <div>
//                 <div className="flex justify-between items-center mb-1">
//                   <label className="text-xs font-semibold text-primary">
//                     Password
//                   </label>
//                   {!isSignup && (
//                     <button
//                       type="button"
//                       onClick={() => {
//                         setIsForgot(true);
//                         setError(null);
//                       }}
//                       className="text-[11px] text-accent hover:underline"
//                     >
//                       Forgot Password?
//                     </button>
//                   )}
//                 </div>
//                 <div className="relative">
//                   <Lock className="absolute left-3 top-3 w-4 h-4 text-text-muted" />
//                   <input
//                     type={showPassword ? "text" : "password"}
//                     required
//                     value={password}
//                     onChange={(e) => {
//                       setError(null);
//                       setPassword(e.target.value);
//                     }}
//                     placeholder="••••••••"
//                     className="w-full pl-9 pr-10 py-2.5 bg-surface-hover border border-default rounded-xl text-xs text-primary placeholder-text-muted focus:outline-none focus:border-accent"
//                   />
//                   <button
//                     type="button"
//                     onClick={() => setShowPassword(!showPassword)}
//                     className="absolute right-3 top-3 text-text-muted hover:text-primary focus:outline-none transition-colors"
//                   >
//                     {showPassword ? (
//                       <EyeOff className="w-4 h-4" />
//                     ) : (
//                       <Eye className="w-4 h-4" />
//                     )}
//                   </button>
//                 </div>
//               </div>

//               {isSignup && (
//                 <div className="mt-4 space-y-3">
//                   <div className="flex items-start gap-2 text-[10px] text-text-muted">
//                     <input
//                       type="checkbox"
//                       checked={isConsentChecked}
//                       onChange={(e) => setIsConsentChecked(e.target.checked)}
//                       className="mt-0.5 rounded border-default text-accent focus:ring-accent"
//                     />
//                     <span>
//                       I have read and agree to the{" "}
//                       <button
//                         type="button"
//                         onClick={() => setIsPrivacyModalOpen(true)}
//                         className="font-bold text-accent hover:underline"
//                       >
//                         Privacy Policy
//                       </button>
//                       .
//                     </span>
//                   </div>

//                   <div className="rounded-2xl border border-default bg-surface-hover p-3 space-y-2.5">
//                     <div className="flex items-center justify-between">
//                       <div className="text-[10px] font-bold uppercase tracking-wider text-primary">
//                         Granular Data Permissions
//                       </div>
//                       <span className="text-[9px] text-text-muted">
//                         Location is required
//                       </span>
//                     </div>

//                     <ConsentRow
//                       icon={<MapPin className="w-3.5 h-3.5" />}
//                       color="text-emergency"
//                       title="Location tracking (GPS) — required"
//                       description="Real-time coordinates shared with your linked family members for safe-zone monitoring and emergency dispatch."
//                       checked={consentLocation}
//                       onChange={(v) => {
//                         if (!v) {
//                           setError(
//                             "Location tracking is required — GuardianAI cannot function without GPS. " +
//                               "Without it, SOS dispatch, safe-zone alerts, and live guardian tracking will not work.",
//                           );
//                           setConsentLocation(true);
//                           return;
//                         }
//                         setError(null);
//                         setConsentLocation(true);
//                       }}
//                       required
//                       locked
//                     />

//                     <ConsentRow
//                       icon={<Users className="w-3.5 h-3.5" />}
//                       color="text-accent"
//                       title="Emergency contacts access — optional"
//                       description="Names and phone numbers of your saved trusted contacts shared with linked guardians during an emergency. You can change this in Settings later."
//                       checked={consentContacts}
//                       onChange={setConsentContacts}
//                     />

//                     <ConsentRow
//                       icon={<BotMessageSquare className="w-3.5 h-3.5" />}
//                       color="text-amber-600"
//                       title="AI chat data (Gemini) — optional"
//                       description="Conversations with the GuardianAI assistant are sent to Google's Gemini AI to generate safety advice. Declining this disables the AI chat and risk-assessment features only — SOS, geofencing, and contact alerts still work."
//                       checked={consentAiChat}
//                       onChange={setConsentAiChat}
//                     />
//                   </div>
//                 </div>
//               )}

//               <button
//                 type="submit"
//                 disabled={isLoading}
//                 className="w-full py-3 font-bold text-on-accent bg-accent hover:bg-accent-hover rounded-xl shadow-lg transition flex items-center justify-center gap-2 mt-2 disabled:opacity-60 disabled:cursor-not-allowed"
//               >
//                 <span>
//                   {isLoading
//                     ? "Please wait..."
//                     : isSignup
//                       ? "Create Guardian Account"
//                       : "Sign In to GuardianAI"}
//                 </span>
//                 {!isLoading && <ArrowRight className="w-4 h-4" />}
//               </button>

//               <div className="pt-2 text-center text-xs text-text-muted">
//                 {isSignup ? "Already registered?" : "Don't have an account?"}{" "}
//                 <button
//                   type="button"
//                   onClick={() => {
//                     const nextSignup = !isSignup;
//                     setIsSignup(nextSignup);
//                     clearAuthFields();
//                     setIsForgot(false);
//                   }}
//                   className="font-bold text-accent underline ml-1"
//                 >
//                   {isSignup ? "Sign In" : "Register Profile"}
//                 </button>
//               </div>
//             </form>
//           )}
//         </div>
//       )}
//     </div>
//   );
// };

// const ConsentRow: React.FC<{
//   icon: React.ReactNode;
//   color: string;
//   title: string;
//   description: string;
//   checked: boolean;
//   onChange: (checked: boolean) => void;
//   required?: boolean;
//   locked?: boolean;
// }> = ({
//   icon,
//   color,
//   title,
//   description,
//   checked,
//   onChange,
//   required,
//   locked,
// }) => {
//   return (
//     <div className="flex items-start gap-2.5">
//       <div
//         className={`mt-0.5 p-1.5 rounded-lg bg-surface border border-default ${color}`}
//       >
//         {icon}
//       </div>
//       <div className="flex-1 min-w-0">
//         <div className="text-[11px] font-bold text-primary flex items-center gap-1.5 flex-wrap">
//           <span>{title}</span>
//           {required && (
//             <span className="px-1.5 py-0.5 rounded text-[8px] font-extrabold uppercase tracking-wider bg-emergency/10 text-emergency border border-emergency/20">
//               Required
//             </span>
//           )}
//         </div>
//         <div className="text-[10px] text-text-muted leading-snug">
//           {description}
//         </div>
//       </div>
//       <button
//         type="button"
//         role="switch"
//         aria-checked={checked}
//         aria-disabled={locked}
//         onClick={() => {
//           if (locked) return;
//           onChange(!checked);
//         }}
//         className={`shrink-0 w-9 h-5 rounded-full transition-colors flex items-center px-0.5 ${
//           checked ? "bg-accent" : "bg-border"
//         } ${locked ? "opacity-70 cursor-not-allowed" : ""}`}
//       >
//         <div
//           className={`w-4 h-4 rounded-full bg-white transition-transform ${
//             checked ? "translate-x-4" : "translate-x-0"
//           }`}
//         />
//       </button>
//     </div>
//   );
// };

// export default AuthScreen;

import React, { useState, useEffect } from "react";
import {
  Lock,
  Mail,
  User,
  Phone,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  MapPin,
  Users,
  BotMessageSquare,
  ShieldCheck,
} from "lucide-react";
import { useApp } from "../../context/AppState";
import { UserRole } from "../../types";
import { IglooBackground } from "../../components/ui/IglooBackground";
import { useTranslation } from "react-i18next";

import LogoParticleReveal from "../../components/ui/LogoParticleReveal";


export const AuthScreen: React.FC = () => {
  const { t } = useTranslation();
  const { login, signup, resetPassword, setIsPrivacyModalOpen } = useApp();

  const [isSignup, setIsSignup] = useState<boolean>(false);
  const [isForgot, setIsForgot] = useState<boolean>(false);
  const [forgotSent, setForgotSent] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [showPassword, setShowPassword] = useState<boolean>(false);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<UserRole>("Woman");
  const [isConsentChecked, setIsConsentChecked] = useState(false);

  // Granular per-category consent flags
  const [consentLocation, setConsentLocation] = useState(true);
  const [consentContacts, setConsentContacts] = useState(true);
  const [consentAiChat, setConsentAiChat] = useState(true);

  // Splash sequence state
  const [stage, setStage] = useState<"intro" | "login">("intro");
  const [introFadingOut, setIntroFadingOut] = useState(false);
  const [cardVisible, setCardVisible] = useState(false);

  const handleLogoFormed = () => {
    setTimeout(() => {
      setIntroFadingOut(true);
      setTimeout(() => setStage("login"), 700);
    }, 500);
  };

  const handleSkipIntro = () => {
    if (introFadingOut) return;
    setIntroFadingOut(true);
    setTimeout(() => setStage("login"), 700);
  };

  useEffect(() => {
    if (stage === "login") {
      const id = requestAnimationFrame(() => setCardVisible(true));
      return () => cancelAnimationFrame(id);
    }
  }, [stage]);

  const clearAuthFields = () => {
    setName("");
    setEmail("");
    setPhone("");
    setPassword("");
    setRole("Woman");
    setError(null);
    setForgotSent(false);
    setIsConsentChecked(false);
    setConsentLocation(true);
    setConsentContacts(true);
    setConsentAiChat(true);
  };

  const getFriendlyAuthErrorMessage = (err: any) => {
    const code = err?.code || "";
    const message = (err?.message || "").toLowerCase();

    if (code.includes("weak-password") || message.includes("weak password")) {
      return t("authErrors.weakPassword");
    }
    if (
      code.includes("email-already-in-use") ||
      message.includes("already in use")
    ) {
      return t("authErrors.emailExists");
    }
    if (code.includes("invalid-email") || message.includes("invalid email")) {
      return t("authErrors.invalidEmail");
    }
    if (
      code.includes("user-not-found") ||
      code.includes("wrong-password") ||
      message.includes("user not found") ||
      message.includes("wrong password")
    ) {
      return t("authErrors.invalidCredentials");
    }
    if (
      code.includes("too-many-requests") ||
      message.includes("too many requests")
    ) {
      return t("authErrors.tooManyAttempts");
    }
    return err?.message || t("authErrors.failed");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSignup && !isValidPhone(phone)) {
      setError(t("authErrors.invalidPhone", { defaultValue: "Enter a valid mobile number, for example 03XX XXXXXXX (11 digits)." }));
      return;
    }
    if (isSignup && !isConsentChecked) {
      setError(
        t("authErrors.acceptPolicy"),
      );
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      if (isSignup) {
        await signup(name, email, password, normalizePhone(phone) ?? phone, role, {
          shareLocationWithGuardians: consentLocation,
          shareContactsWithGuardians: consentContacts,
          shareAiConversations: consentAiChat,
        });
      } else {
        await login(email, password);
      }
    } catch (err: any) {
      setError(getFriendlyAuthErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);
    try {
      await resetPassword(email);
      setForgotSent(true);
    } catch (err: any) {
      setError(getFriendlyAuthErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen relative overflow-hidden flex items-center justify-center p-4 text-slate-100 bg-[#060c18]">
      <IglooBackground />

      {/* Intro Splash Stage */}
      {stage === "intro" && (
        <div
          onClick={handleSkipIntro}
          onTouchStart={handleSkipIntro}
          className={`absolute inset-0 z-30 flex flex-col items-center justify-center gap-6 cursor-pointer transition-all duration-700 ease-out ${
            introFadingOut
              ? "opacity-0 scale-95 pointer-events-none"
              : "opacity-100 scale-100"
          }`}
        >
          <LogoParticleReveal
            src="/guardianai-logo.png"
            size={360}
            sampleResolution={300}
            pointSize={6.8}
            duration={15}
            startDelay={0.15}
            onComplete={handleLogoFormed}
          />
          <div className="relative flex flex-col items-center pointer-events-none text-center px-4">
            <span className="mb-2 text-[11px] font-bold uppercase tracking-[0.35em] text-teal-300 bg-teal-950/60 px-3.5 py-1 rounded-full border border-teal-500/30 shadow-[0_0_15px_rgba(20,184,166,0.2)] backdrop-blur-md">
              {t("auth.introKicker")}
            </span>
            <h1 className="text-4xl font-black tracking-tight text-white drop-shadow-xl">
              GuardianAI <span className="text-teal-400">360</span>
            </h1>
          </div>
        </div>
      )}

      {/* Login / Auth Form Card Stage */}
      {stage === "login" && (
        <div
          className={`auth-dark-card w-full max-w-lg bg-[#0d1627]/90 backdrop-blur-xl border border-teal-500/20 rounded-3xl p-6 sm:p-8 shadow-[0_10px_40px_rgba(0,0,0,0.6)] relative z-10 transition-all duration-700 ease-out ${
            cardVisible
              ? "opacity-100 translate-y-0"
              : "opacity-0 translate-y-8"
          }`}
        >
          {/* Header & Smooth Breathing Logo */}
          <div className="flex flex-col items-center text-center mb-6">
            <div className="relative mb-3 flex items-center justify-center">
              <div className="absolute inset-0 rounded-full bg-teal-500/20 blur-xl animate-pulse" />
              <img
                src="/icon-192.png"
                alt={t("auth.logoAlt")}
                className="relative z-10 w-16 h-16 object-contain filter drop-shadow-[0_0_10px_rgba(45,212,191,0.5)] animate-smooth-glow"
              />
            </div>
            <h2 className="text-2xl font-extrabold tracking-tight text-white">
              GuardianAI <span className="text-teal-400">360</span>
            </h2>
            <p className="text-xs text-slate-300 mt-1 max-w-xs">
              {t("auth.subtitle")}
            </p>
          </div>

          {/* Mode Switcher Tabs */}
          {!isForgot && (
            <div className="grid grid-cols-2 p-1 mb-6 bg-[#070d18] rounded-2xl border border-white/10">
              <button
                type="button"
                onClick={() => {
                  setIsSignup(false);
                  clearAuthFields();
                }}
                className={`py-2 text-xs font-bold rounded-xl transition-all ${
                  !isSignup
                    ? "bg-teal-500 text-slate-950 shadow-md shadow-teal-500/20"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                {t("auth.signIn")}
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsSignup(true);
                  clearAuthFields();
                }}
                className={`py-2 text-xs font-bold rounded-xl transition-all ${
                  isSignup
                    ? "bg-teal-500 text-slate-950 shadow-md shadow-teal-500/20"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                {t("auth.createAccount")}
              </button>
            </div>
          )}

          {isForgot ? (
            /* Forgot Password Section */
            <form onSubmit={handleForgotSubmit} className="space-y-4">
              <div className="text-center space-y-1 mb-4">
                <h3 className="text-base font-bold text-white">
                  {t("auth.resetAccess")}
                </h3>
                <p className="text-xs text-slate-400">
                  {t("auth.resetDescription")}
                </p>
              </div>

              {forgotSent ? (
                <div className="p-4 rounded-2xl bg-emerald-950/40 border border-emerald-500/30 text-emerald-300 text-xs text-center space-y-2 backdrop-blur-md">
                  <CheckCircle2 className="w-8 h-8 mx-auto text-emerald-400" />
                  <p className="font-bold text-sm">{t("auth.instructionsSent")}</p>
                  <p className="text-[11px] text-emerald-200/80">
                    {t("auth.checkInbox")}
                  </p>
                  <button
                    type="button"
                    onClick={() => setIsForgot(false)}
                    className="mt-3 inline-block px-4 py-2 text-xs font-bold text-slate-950 bg-emerald-400 rounded-xl hover:bg-emerald-300 transition"
                  >
                    {t("auth.returnLogin")}
                  </button>
                </div>
              ) : (
                <>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      {t("auth.email")}
                    </label>
                    <div className="relative">
                      <Mail className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" />
                      <input
                        type="email"
                        dir="ltr"
                        required
                        value={email}
                        onChange={(e) => {
                          setError(null);
                          setEmail(e.target.value);
                        }}
                        placeholder={t("auth.emailPlaceholder")}
                        className="w-full pl-10 pr-4 py-2.5 text-left bg-[#070d18] border border-slate-700/60 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-teal-400 transition"
                      />
                    </div>
                  </div>

                  {error && (
                    <div className="p-3 rounded-xl border border-rose-500/30 bg-rose-950/30 text-rose-300 text-xs font-medium">
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full py-3 text-xs font-bold text-slate-950 bg-teal-400 hover:bg-teal-300 rounded-xl shadow-lg shadow-teal-500/20 transition disabled:opacity-50"
                  >
                    {isLoading
                      ? t("auth.dispatchingEmail")
                      : t("auth.sendResetLink")}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsForgot(false);
                      setError(null);
                    }}
                    className="w-full text-center text-xs text-slate-400 hover:text-white transition"
                  >
                    {t("auth.cancelReturn")}
                  </button>
                </>
              )}
            </form>
          ) : (
            /* Main Login / Signup Form */
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Role Selection */}
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-2">
                  {t("auth.selectRole")}
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(["Woman", "Parent", "Child"] as UserRole[]).map((r) => (
                    <button
                      type="button"
                      key={r}
                      onClick={() => setRole(r)}
                      className={`py-2 px-3 text-xs font-bold rounded-xl border transition-all text-center ${
                        role === r
                          ? "bg-teal-500/20 border-teal-400 text-teal-300 shadow-sm"
                          : "bg-[#070d18] border-white/10 text-slate-400 hover:border-white/20"
                      }`}
                    >
                      {t(`auth.roles.${r.toLowerCase()}`, { defaultValue: r })}
                    </button>
                  ))}
                </div>
              </div>

              {error && (
                <div className="p-3 rounded-xl border border-rose-500/30 bg-rose-950/30 text-rose-300 text-xs font-medium">
                  {error}
                </div>
              )}

              {isSignup && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      {t("auth.fullName")}
                    </label>
                    <div className="relative">
                      <User className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" />
                      <input
                        type="text"
                        dir="auto"
                        required
                        value={name}
                        onChange={(e) => {
                          setError(null);
                          setName(e.target.value);
                        }}
                        placeholder={t("auth.namePlaceholder")}
                        className="w-full pl-10 pr-4 py-2.5 text-start bg-[#070d18] border border-slate-700/60 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-teal-400 transition"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      {t("auth.phone")}
                    </label>
                    <div className="relative">
                      <Phone className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" />
                      <input
                        type="tel"
                        dir="ltr"
                        required
                        value={phone}
                        onChange={(e) => {
                          setError(null);
                          setPhone(e.target.value);
                        }}
                        placeholder={t("auth.phonePlaceholder")}
                        className="w-full pl-10 pr-4 py-2.5 text-left bg-[#070d18] border border-slate-700/60 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-teal-400 transition"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  {t("auth.email")}
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" />
                  <input
                    type="email"
                    dir="ltr"
                    required
                    value={email}
                    onChange={(e) => {
                      setError(null);
                      setEmail(e.target.value);
                    }}
                    placeholder={t("auth.emailPlaceholder")}
                    className="w-full pl-10 pr-4 py-2.5 text-left bg-[#070d18] border border-slate-700/60 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-teal-400 transition"
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="text-xs font-medium text-slate-300">
                    {t("auth.password")}
                  </label>
                  {!isSignup && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsForgot(true);
                        setError(null);
                      }}
                      className="text-[11px] text-teal-400 hover:underline"
                    >
                      {t("auth.forgot")}
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" />
                  <input
                    type={showPassword ? "text" : "password"}
                    dir="ltr"
                    required
                    value={password}
                    onChange={(e) => {
                      setError(null);
                      setPassword(e.target.value);
                    }}
                    placeholder={t("auth.passwordPlaceholder")}
                    className="w-full pl-10 pr-10 py-2.5 text-left bg-[#070d18] border border-slate-700/60 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-teal-400 transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-3 text-slate-400 hover:text-white transition"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              {isSignup && (
                <div className="space-y-3 pt-2">
                  <div className="rounded-2xl border border-white/10 bg-[#070d18] p-3 space-y-2">
                    <div className="flex items-center justify-between border-b border-white/5 pb-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1">
                        <ShieldCheck className="w-3.5 h-3.5 text-teal-400" />{" "}
                        {t("auth.granularPrivacy")}
                      </span>
                    </div>

                    <ConsentRow
                      icon={<MapPin className="w-3.5 h-3.5" />}
                      color="text-rose-400"
                      title={t("auth.consent.gpsTitle")}
                      description={t("auth.consent.gpsDescription")}
                      checked={consentLocation}
                      onChange={(v) => {
                        if (!v) {
                          setError(
                            t("authErrors.gpsRequired"),
                          );
                          setConsentLocation(true);
                          return;
                        }
                        setError(null);
                        setConsentLocation(true);
                      }}
                      required
                      locked
                    />

                    <ConsentRow
                      icon={<Users className="w-3.5 h-3.5" />}
                      color="text-teal-400"
                      title={t("auth.consent.contactsTitle")}
                      description={t("auth.consent.contactsDescription")}
                      checked={consentContacts}
                      onChange={setConsentContacts}
                    />

                    <ConsentRow
                      icon={<BotMessageSquare className="w-3.5 h-3.5" />}
                      color="text-amber-400"
                      title={t("auth.consent.aiTitle")}
                      description={t("auth.consent.aiDescription")}
                      checked={consentAiChat}
                      onChange={setConsentAiChat}
                    />
                  </div>

                  <div className="flex items-center gap-2 text-[11px] text-slate-400 px-1">
                    <input
                      type="checkbox"
                      id="privacyTerms"
                      checked={isConsentChecked}
                      onChange={(e) => setIsConsentChecked(e.target.checked)}
                      className="rounded border-slate-700 bg-[#070d18] text-teal-500 focus:ring-teal-400"
                    />
                    <label htmlFor="privacyTerms">
                      {t("auth.agreeTo")}{" "}
                      <button
                        type="button"
                        onClick={() => setIsPrivacyModalOpen(true)}
                        className="text-teal-400 font-semibold hover:underline"
                      >
                        {t("auth.privacyTerms")}
                      </button>
                    </label>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3 mt-2 text-xs font-bold text-slate-950 bg-teal-400 hover:bg-teal-300 rounded-xl shadow-lg shadow-teal-500/20 transition flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <span>
                  {isLoading
                    ? t("auth.processing")
                    : isSignup
                      ? t("auth.completeRegistration")
                      : t("auth.signInAccount")}
                </span>
                {!isLoading && <ArrowRight className="w-4 h-4" />}
              </button>
            </form>
          )}
        </div>
      )}

      {/* Animation Styles */}
      <style>{`
        @keyframes smoothGlow {
          0%, 100% {
            transform: scale(1);
            filter: drop-shadow(0 0 8px rgba(45, 212, 191, 0.4));
          }
          50% {
            transform: scale(1.05);
            filter: drop-shadow(0 0 16px rgba(45, 212, 191, 0.7));
          }
        }
        .animate-smooth-glow {
          animation: smoothGlow 3.5s ease-in-out infinite;
        }
      `}</style>
    </div>
  );
};

interface ConsentRowProps {
  icon: React.ReactNode;
  color: string;
  title: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  required?: boolean;
  locked?: boolean;
}

const ConsentRow: React.FC<ConsentRowProps> = ({
  icon,
  color,
  title,
  description,
  checked,
  onChange,
  required,
  locked,
}) => {
  const { t } = useTranslation();
  return (
    <div className="flex items-start justify-between gap-3 p-2 rounded-xl bg-[#0b1322] border border-white/5">
      <div className="flex items-start gap-2.5">
        <div className={`mt-0.5 ${color}`}>{icon}</div>
        <div>
          <div className="text-[11px] font-semibold text-white flex items-center gap-1.5">
            {title}
            {required && (
              <span className="text-[8px] font-bold text-rose-400 bg-rose-500/10 px-1.5 py-0.5 rounded border border-rose-500/20">
                {t("auth.compulsory")}
              </span>
            )}
          </div>
          <p className="text-[10px] text-slate-300 leading-snug">
            {description}
          </p>
        </div>
      </div>
      <input
        type="checkbox"
        checked={checked}
        disabled={locked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-1 rounded border-slate-700 bg-[#070d18] text-teal-500 focus:ring-teal-400 disabled:opacity-50"
      />
    </div>
  );
};

export default AuthScreen;