import { ArrowLeft, MessageCircle, Sparkles } from 'lucide-react';
import cidadeImplantacaoArt from '../assets/images/cidade_implantacao_ilustracao_1797825650725.jpg';
import type { CityConfig } from '../data/cities';

interface CidadeEmImplantacaoCardProps {
  city: CityConfig;
  officialWhatsappNumber?: string;
  onSelectActiveCity: (slug: string) => void;
}

const DEFAULT_LAUNCH_WHATSAPP_NUMBER = '5532999358006';

export function CidadeEmImplantacaoCard({
  city,
  officialWhatsappNumber,
  onSelectActiveCity,
}: CidadeEmImplantacaoCardProps) {
  const cityLabel = `${city.nome} – ${city.uf}`;
  const targetWa = (officialWhatsappNumber || DEFAULT_LAUNCH_WHATSAPP_NUMBER).replace(/\D/g, '') || DEFAULT_LAUNCH_WHATSAPP_NUMBER;
  const whatsappUrl = `https://wa.me/${targetWa}?text=${encodeURIComponent(
    `Olá! Quero reservar uma vaga inicial na vitrine do mapa de ${cityLabel} no Achou Local com condição de lançamento.`
  )}`;

  return (
    <div className="pointer-events-none absolute inset-0 z-[480] flex items-end sm:items-center justify-center p-3 sm:p-5">
      <section
        aria-label={`Cidade em implantação: ${cityLabel}`}
        className="pointer-events-auto w-full max-w-[440px] rounded-2xl overflow-hidden bg-[#0B1322]/96 backdrop-blur-xl border border-cyan-400/45 shadow-[0_24px_60px_rgba(2,6,23,0.85),0_0_28px_rgba(0,210,255,0.16)] text-slate-100"
      >
        <div className="relative h-36 sm:h-44 w-full overflow-hidden bg-[#08101E]">
          <img
            src={cidadeImplantacaoArt}
            alt={`Ilustração de lançamento do Achou Local em ${cityLabel}`}
            className="w-full h-full object-cover object-center"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#0B1322] via-[#0B1322]/30 to-transparent"
          />
          <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/95 text-slate-950 text-[10px] font-extrabold tracking-wide uppercase shadow-lg">
            <Sparkles className="w-3 h-3 shrink-0" />
            <span>Cidade em implantação</span>
          </span>
        </div>

        <div className="p-4 space-y-3">
          <div className="space-y-1.5">
            <h2 className="text-base sm:text-[17px] font-extrabold text-white leading-tight">
              Sua cidade está ganhando um mapa vivo!
            </h2>
            <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed">
              O Achou Local ainda está implantando comércios em{' '}
              <strong className="text-[#00D2FF]">{cityLabel}</strong>. Explore
              uma cidade ativa agora para ver como funciona ou coloque sua loja
              na vitrine com condição de lançamento.
            </p>
          </div>

          <div className="space-y-2 pt-0.5">
            <button
              type="button"
              onClick={() => onSelectActiveCity('astolfo-dutra-mg')}
              className="w-full min-h-[42px] px-4 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-lg shadow-sky-950/50 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
              <span>Explorar cidade ativa (Astolfo Dutra – MG)</span>
            </button>

            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full min-h-[42px] px-4 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-lg shadow-emerald-950/40 transition-colors"
            >
              <MessageCircle className="w-4 h-4 shrink-0" />
              <span>Cadastrar minha loja</span>
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
