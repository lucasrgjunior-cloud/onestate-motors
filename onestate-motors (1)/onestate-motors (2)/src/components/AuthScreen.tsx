import React, { useState } from 'react';
import {
  Check,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  User,
  ArrowRight,
} from 'lucide-react';
import { isFirebaseConfigured } from '../config';
import { HERO_SHOWROOM_IMAGE } from '../data/seedListings';
import {
  enterInstantDemoSession,
  loginWithEmail,
  registerWithEmail,
  signInWithGoogleAccount,
} from '../services/authService';
import type { UserSession } from '../types';
import { validateEmail, validateStrongPassword } from '../utils/security';
import { SafeImage } from './SafeImage';

interface AuthScreenProps {
  onAuthenticated: (session: UserSession, notice?: string) => void;
  onErrorToast: (title: string, description?: string) => void;
}

export function AuthScreen({ onAuthenticated, onErrorToast }: AuthScreenProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const pwRules = validateStrongPassword(password);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!validateEmail(email)) {
      setFormError('Digite um endereço de e-mail válido.');
      return;
    }

    if (mode === 'register') {
      if (displayName.trim().length < 2) {
        setFormError('Informe seu nome ou apelido no OneState (mínimo 2 caracteres).');
        return;
      }
      if (!pwRules.isValid) {
        setFormError('Sua senha precisa atender a todos os critérios de segurança abaixo.');
        return;
      }
    } else if (password.length < 8) {
      setFormError('Informe sua senha (mínimo 8 caracteres).');
      return;
    }

    setSubmitting(true);
    try {
      const result =
        mode === 'register'
          ? await registerWithEmail(displayName, email, password)
          : await loginWithEmail(email, password);
      setPassword('');
      onAuthenticated(result.session, result.notice);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Falha na autenticação.';
      setFormError(message);
      onErrorToast('Não foi possível autenticar', message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setFormError(null);
    setGoogleLoading(true);
    try {
      const result = await signInWithGoogleAccount();
      onAuthenticated(result.session, 'Login realizado com sua conta Google.');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erro ao entrar com Google.';
      setFormError(message);
      onErrorToast('Falha no login Google', message);
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleInstantDemo = async () => {
    setFormError(null);
    setSubmitting(true);
    try {
      const result = await enterInstantDemoSession();
      onAuthenticated(
        result.session,
        'Modo demonstração em memória ativo. Explore, anuncie e gerencie veículos livremente.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0E0F12] text-[#F4F5F7] grid lg:grid-cols-12">
      {/* Coluna Esquerda — Vitrine Editorial Dark */}
      <div className="relative hidden lg:flex lg:col-span-7 flex-col justify-between overflow-hidden border-r border-white/[0.08]">
        <SafeImage
          src={HERO_SHOWROOM_IMAGE}
          alt="Showroom automotivo OneState Motors"
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0E0F12] via-[#0E0F12]/60 to-[#0E0F12]/40" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0E0F12]/80 via-transparent to-[#0E0F12]/90" />

        <div className="relative z-10 p-10 xl:p-14">
          <span className="text-2xl font-extrabold tracking-tight text-white">
            OneState <span className="text-[#EE2B3B]">Motors</span>
          </span>
        </div>

        <div className="relative z-10 p-10 xl:p-14 max-w-2xl">
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-[#E5E7EB]/80">
            Marketplace Oficial de Jogadores · OneState RP
          </p>
          <h1 className="mt-4 text-4xl xl:text-5xl font-extrabold tracking-tight text-white leading-[1.1]">
            Compre e anuncie veículos com documento comprovado.
          </h1>
          <p className="mt-5 text-base text-[#C4C9D4] leading-relaxed max-w-xl">
            Negocie superesportivos, projetos JDM e veículos full tunados em KK ou PX com
            verificação visual do documento e contato direto no WhatsApp.
          </p>

          <div className="mt-10 grid grid-cols-3 gap-6 border-t border-white/[0.12] pt-6">
            <div>
              <p className="font-mono text-2xl font-bold text-white tabular-nums">100%</p>
              <p className="mt-1 text-xs text-[#9CA3AF]">Anúncios com documento</p>
            </div>
            <div>
              <p className="font-mono text-2xl font-bold text-white tabular-nums">KK / PX</p>
              <p className="mt-1 text-xs text-[#9CA3AF]">Cotação nas duas moedas</p>
            </div>
            <div>
              <p className="font-mono text-2xl font-bold text-white tabular-nums">Direto</p>
              <p className="mt-1 text-xs text-[#9CA3AF]">Negociação via WhatsApp</p>
            </div>
          </div>
        </div>
      </div>

      {/* Coluna Direita — Formulário de Acesso Seguro */}
      <div className="lg:col-span-5 flex flex-col justify-center px-5 py-10 sm:px-10 lg:px-12 xl:px-16">
        <div className="mx-auto w-full max-w-md">
          {/* Brand mobile */}
          <div className="mb-8 lg:hidden">
            <span className="text-2xl font-extrabold tracking-tight text-white">
              OneState <span className="text-[#EE2B3B]">Motors</span>
            </span>
            <p className="mt-1 text-sm text-[#9CA3AF]">
              Marketplace de veículos verificados do OneState RP
            </p>
          </div>

          {/* Acesso principal na nuvem via Google */}
          <button
            type="button"
            disabled={submitting || googleLoading}
            onClick={handleGoogleSignIn}
            className="flex h-12 w-full items-center justify-center gap-2.5 rounded-lg bg-white px-4 text-sm font-bold text-[#0E0F12] transition-colors hover:bg-[#E5E7EB] disabled:opacity-60 whitespace-nowrap cursor-pointer"
          >
            {googleLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                />
                <path
                  fill="#4285F4"
                  d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.86-3c-.98.66-2.23 1.06-3.42 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
              </svg>
            )}
            Entrar com Google (Online · Recomendado)
          </button>
          <p className="mt-2 text-center text-[11px] text-[#8B92A5]">
            Seus anúncios ficam salvos no banco e visíveis para todos os jogadores.
          </p>

          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-white/[0.08]" />
            <span className="text-xs text-[#6B7280]">ou entre com qualquer e-mail</span>
            <div className="h-px flex-1 bg-white/[0.08]" />
          </div>

          {/* Seletor Login / Cadastro */}
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#16181D] p-1 border border-white/[0.08]">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setFormError(null);
              }}
              className={`min-h-[40px] rounded-md text-sm font-semibold transition-colors cursor-pointer ${
                mode === 'login'
                  ? 'bg-[#232732] text-white'
                  : 'text-[#9CA3AF] hover:text-white'
              }`}
            >
              Entrar
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setFormError(null);
              }}
              className={`min-h-[40px] rounded-md text-sm font-semibold transition-colors cursor-pointer ${
                mode === 'register'
                  ? 'bg-[#232732] text-white'
                  : 'text-[#9CA3AF] hover:text-white'
              }`}
            >
              Criar conta
            </button>
          </div>

          <div className="mt-5">
            <h2 className="text-xl font-bold tracking-tight text-white">
              {mode === 'login' ? 'Acesse sua garagem' : 'Cadastre-se no marketplace'}
            </h2>
            <p className="mt-1 text-xs text-[#9CA3AF]">
              {mode === 'login'
                ? 'Aceita qualquer e-mail (Gmail, Hotmail, Outlook, Yahoo e outros) com sua senha.'
                : 'Cadastre-se com qualquer e-mail (Gmail, Hotmail, Outlook, etc.) e senha forte.'}
            </p>
          </div>

          {formError && (
            <div
              role="alert"
              className="mt-4 rounded-lg border border-[#EE2B3B]/40 bg-[#EE2B3B]/10 px-4 py-3 text-sm text-[#FCA5A5]"
            >
              {formError}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
            {mode === 'register' && (
              <div>
                <label
                  htmlFor="auth-name"
                  className="block text-xs font-medium text-[#D1D5DB] mb-1.5"
                >
                  Nome ou apelido no OneState
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
                  <input
                    id="auth-name"
                    type="text"
                    autoComplete="name"
                    maxLength={60}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Ex: Lucas Drift"
                    className="h-12 w-full rounded-lg border border-white/[0.1] bg-[#16181D] pl-10 pr-4 text-sm text-white placeholder-[#6B7280] transition-colors focus:border-[#EE2B3B] focus:outline-none"
                    required
                  />
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="block text-xs font-medium text-[#D1D5DB] mb-1.5"
              >
                E-mail
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
                <input
                  id="auth-email"
                  type="email"
                  autoComplete="email"
                  maxLength={120}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="voce@hotmail.com ou voce@gmail.com"
                  className="h-12 w-full rounded-lg border border-white/[0.1] bg-[#16181D] pl-10 pr-4 text-sm text-white placeholder-[#6B7280] transition-colors focus:border-[#EE2B3B] focus:outline-none"
                  required
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="block text-xs font-medium text-[#D1D5DB] mb-1.5"
              >
                Senha
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mínimo 8 caracteres"
                  className="h-12 w-full rounded-lg border border-white/[0.1] bg-[#16181D] pl-10 pr-11 text-sm text-white placeholder-[#6B7280] transition-colors focus:border-[#EE2B3B] focus:outline-none"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-2 text-[#9CA3AF] hover:text-white cursor-pointer"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {/* Checklist em tempo real de senha forte no cadastro */}
            {mode === 'register' && (
              <div className="rounded-lg border border-white/[0.06] bg-[#14161B] p-3.5">
                <p className="text-xs font-medium text-[#9CA3AF] mb-2.5">
                  Requisitos de senha forte
                </p>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <PasswordRuleItem met={pwRules.hasMinLength} label="Mín. 8 caracteres" />
                  <PasswordRuleItem met={pwRules.hasUppercase} label="1 letra maiúscula" />
                  <PasswordRuleItem met={pwRules.hasNumber} label="1 número" />
                  <PasswordRuleItem met={pwRules.hasSymbol} label="1 símbolo (!@#$)" />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || googleLoading}
              className="mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#EE2B3B] px-5 text-sm font-bold text-white transition-colors hover:bg-[#FF3B4B] disabled:opacity-60 cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Validando acesso...
                </>
              ) : (
                <>
                  {mode === 'login' ? 'Entrar com e-mail e senha' : 'Criar conta segura'}
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          {!isFirebaseConfigured && (
            <div className="mt-5 text-center">
              <button
                type="button"
                disabled={submitting || googleLoading}
                onClick={handleInstantDemo}
                className="text-xs font-medium text-[#8B92A5] underline-offset-4 hover:text-white hover:underline disabled:opacity-60 cursor-pointer"
              >
                Testar em modo demonstração local (banco não configurado)
              </button>
            </div>
          )}

          <div className="mt-6 flex items-start gap-2.5 text-xs text-[#8B92A5]">
            <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              Autenticação protegida sem armazenamento de senhas em texto puro ou dados sensíveis
              no navegador.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function PasswordRuleItem({ met, label }: { met: boolean; label: string }) {
  return (
    <div className={`flex items-center gap-1.5 ${met ? 'text-emerald-400' : 'text-[#7D8597]'}`}>
      <span
        className={`flex h-4 w-4 items-center justify-center rounded-full border ${
          met ? 'border-emerald-400 bg-emerald-400/15' : 'border-white/15'
        }`}
      >
        {met && <Check className="h-2.5 w-2.5" />}
      </span>
      <span>{label}</span>
    </div>
  );
}
