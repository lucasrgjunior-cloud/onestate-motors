import { ShieldCheck } from 'lucide-react';
import type { SampleDocumentSpec } from '../types';

interface SampleDocumentCardProps {
  spec: SampleDocumentSpec;
  compact?: boolean;
}

export function SampleDocumentCard({ spec, compact = false }: SampleDocumentCardProps) {
  if (compact) {
    return (
      <div className="flex h-12 w-16 flex-col items-center justify-center rounded border border-emerald-500/30 bg-[#14171F] px-1 text-center shrink-0">
        <ShieldCheck className="h-4 w-4 text-emerald-400" />
        <span className="mt-0.5 font-mono text-[8px] font-bold text-[#D1D5DB] truncate max-w-full">
          {spec.plate}
        </span>
      </div>
    );
  }

  return (
    <div className="aspect-[4/3] w-full overflow-hidden bg-[#0A0B0E] p-3 sm:p-5 flex items-center justify-center">
      <div className="w-full h-full rounded-xl border border-[#2A2E39] bg-gradient-to-br from-[#151821] to-[#0B0D12] overflow-hidden flex flex-col justify-between shadow-inner">
        <div className="h-1.5 w-full bg-gradient-to-r from-[#EE2B3B] to-[#F97316]" />

        <div className="flex-1 p-4 sm:p-5 flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-3 border-b border-white/[0.08] pb-3">
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#9CA3AF]">
                OneState RP · Departamento de Trânsito
              </p>
              <h3 className="mt-1 text-sm sm:text-base font-extrabold tracking-tight text-white">
                Certificado de Propriedade Veicular
              </h3>
            </div>
            <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-[10px] font-bold uppercase text-emerald-400 whitespace-nowrap shrink-0">
              <ShieldCheck className="h-3.5 w-3.5" />
              Regular
            </span>
          </div>

          <div className="grid grid-cols-12 gap-3 items-center">
            <div className="col-span-7 min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#8B92A5]">
                Modelo do Veículo
              </p>
              <p className="mt-0.5 truncate text-sm sm:text-lg font-bold text-white">
                {spec.model}
              </p>
            </div>
            <div className="col-span-5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#8B92A5]">
                Placa
              </p>
              <div className="mt-0.5 rounded border border-[#363C4C] bg-[#1B1F29] px-2.5 py-1 text-center font-mono text-xs sm:text-sm font-bold tracking-widest text-white">
                {spec.plate}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-lg border border-white/[0.07] bg-[#181B24] px-3 py-2">
              <p className="text-[9px] font-semibold uppercase tracking-wider text-[#8B92A5]">
                Tuning / Setup
              </p>
              <p className="mt-0.5 truncate text-xs font-semibold text-[#F4F5F7]">
                {spec.tuning}
              </p>
            </div>
            <div className="rounded-lg border border-white/[0.07] bg-[#181B24] px-3 py-2">
              <p className="text-[9px] font-semibold uppercase tracking-wider text-[#8B92A5]">
                Servidor / Estado
              </p>
              <p className="mt-0.5 truncate text-xs font-semibold text-[#F4F5F7]">
                {spec.server}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 text-[11px]">
            <div className="rounded-lg border border-white/[0.06] bg-[#14171F] px-2.5 py-1.5">
              <span className="block text-[9px] uppercase text-[#8B92A5]">Chassi</span>
              <span className="font-mono text-[10px] font-semibold text-[#E5E7EB] truncate block">
                {spec.chassis}
              </span>
            </div>
            <div className="rounded-lg border border-white/[0.06] bg-[#14171F] px-2.5 py-1.5">
              <span className="block text-[9px] uppercase text-[#8B92A5]">Cor</span>
              <span className="font-semibold text-[#E5E7EB] truncate block">{spec.color}</span>
            </div>
            <div className="rounded-lg border border-white/[0.06] bg-[#14171F] px-2.5 py-1.5">
              <span className="block text-[9px] uppercase text-[#8B92A5]">Hodômetro</span>
              <span className="font-mono font-semibold text-[#E5E7EB] truncate block">
                {spec.km}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-white/[0.08] pt-2.5 text-[11px]">
            <div className="min-w-0">
              <span className="text-[#8B92A5]">Titular: </span>
              <span className="font-semibold text-white">{spec.owner}</span>
            </div>
            <span className="font-mono text-[10px] font-bold text-[#EE2B3B] whitespace-nowrap shrink-0">
              DOC-VERIFICADO
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
