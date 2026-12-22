import { useEffect } from 'react';
import { Mail, MessageCircle, ShieldCheck, FileText, X } from 'lucide-react';
import type { OfficialContactConfig } from '../services/achouLocalStore';

export type LegalModalType = 'privacy' | 'terms';

interface LegalFooterBarProps {
  isDay?: boolean;
  onOpenModal: (type: LegalModalType) => void;
}

export function LegalFooterBar({ isDay = false, onOpenModal }: LegalFooterBarProps) {
  return (
    <footer
      aria-label="Informações institucionais e LGPD"
      className={[
        'w-full min-w-0 max-w-full shrink-0 border-t px-3 sm:px-6 py-1 flex flex-wrap items-center justify-center sm:justify-between gap-x-4 gap-y-0.5 text-[10.5px] transition-colors duration-300 z-20',
        isDay
          ? 'bg-slate-100 border-slate-300 text-slate-600'
          : 'bg-[#060C18] border-white/10 text-slate-400',
      ].join(' ')}
    >
      <span className="hidden sm:inline whitespace-nowrap">
        © {new Date().getFullYear()} Achou Local · Vitrine comercial informativa
      </span>

      <div className="flex items-center justify-center gap-3 sm:gap-4 flex-wrap">
        <button
          type="button"
          onClick={() => onOpenModal('privacy')}
          className={[
            'hover:underline underline-offset-2 font-medium cursor-pointer transition-colors whitespace-nowrap',
            isDay ? 'hover:text-[#0F172A]' : 'hover:text-cyan-300',
          ].join(' ')}
        >
          Política de Privacidade (LGPD)
        </button>

        <span aria-hidden="true" className="opacity-40">
          •
        </span>

        <button
          type="button"
          onClick={() => onOpenModal('terms')}
          className={[
            'hover:underline underline-offset-2 font-medium cursor-pointer transition-colors whitespace-nowrap',
            isDay ? 'hover:text-[#0F172A]' : 'hover:text-cyan-300',
          ].join(' ')}
        >
          Termos de Uso e Moderação
        </button>
      </div>
    </footer>
  );
}

interface LegalModalProps {
  type: LegalModalType;
  officialContact: OfficialContactConfig;
  onClose: () => void;
}

export function LegalModal({ type, officialContact, onClose }: LegalModalProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const isPrivacy = type === 'privacy';
  const email = officialContact.email.trim() || 'achoulocal2026@gmail.com.br';
  const waDigits = officialContact.whatsappNumber.replace(/\D/g, '');
  const waDisplay = officialContact.whatsappDisplay.trim() || waDigits;
  const waUrl = waDigits
    ? `https://wa.me/${waDigits}?text=${encodeURIComponent(
        isPrivacy
          ? 'Olá! Gostaria de tratar sobre privacidade/LGPD ou remoção de dados no Achou Local.'
          : 'Olá! Gostaria de falar com a moderação do Achou Local.'
      )}`
    : '';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-modal-title"
      onClick={onClose}
      className="fixed inset-0 z-[970] bg-slate-950/85 backdrop-blur-sm p-3 sm:p-5 flex items-center justify-center"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl max-h-[90dvh] rounded-2xl bg-[#0B1322] border border-cyan-400/35 shadow-2xl flex flex-col overflow-hidden text-slate-100"
      >
        <div className="shrink-0 px-4 sm:px-6 py-4 bg-[#0F172A] border-b border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={[
                'w-9 h-9 rounded-xl border flex items-center justify-center shrink-0',
                isPrivacy
                  ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                  : 'bg-cyan-500/15 border-cyan-400/40 text-cyan-300',
              ].join(' ')}
            >
              {isPrivacy ? (
                <ShieldCheck className="w-4 h-4" />
              ) : (
                <FileText className="w-4 h-4" />
              )}
            </div>
            <div className="min-w-0">
              <h2
                id="legal-modal-title"
                className="text-sm sm:text-base font-extrabold text-white leading-tight truncate"
              >
                {isPrivacy
                  ? 'Política de Privacidade (LGPD)'
                  : 'Termos de Uso e Moderação'}
              </h2>
              <p className="text-[11px] text-slate-400">
                Achou Local · Transparência e conformidade
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela"
            className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 py-5 space-y-4 text-xs sm:text-[13px] text-slate-300 leading-relaxed">
          {isPrivacy ? (
            <>
              <section className="space-y-1.5">
                <h3 className="text-sm font-bold text-white">
                  1. Uso da Geolocalização (GPS)
                </h3>
                <p>
                  O <strong className="text-white">Achou Local</strong> utiliza a
                  geolocalização (GPS) <strong className="text-white">exclusivamente em tempo real no navegador do usuário</strong>{' '}
                  para centralizar o mapa na cidade atual e ordenar estabelecimentos próximos.
                  Não armazenamos histórico de deslocamento, não rastreamos trajetos e não
                  vendemos ou compartilhamos dados pessoais com terceiros para fins comerciais.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="text-sm font-bold text-white">
                  2. Armazenamento Local (localStorage)
                </h3>
                <p>
                  O aplicativo utiliza o armazenamento local do navegador (
                  <code className="text-cyan-300">localStorage</code>) apenas para{' '}
                  <strong className="text-white">desempenho técnico</strong>, como cache da
                  lista de municípios brasileiros, preferências de tema (dia/noite) e dados de
                  configuração da vitrine. Você pode limpar esses dados a qualquer momento nas
                  configurações do próprio navegador.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="text-sm font-bold text-white">
                  3. Dados Comerciais das Vitrines
                </h3>
                <p>
                  Os nomes, endereços comerciais, horários, fotos, telefones, WhatsApp e links
                  de Instagram exibidos nas vitrines são{' '}
                  <strong className="text-white">informações comerciais autorizadas pelos próprios estabelecimentos</strong>{' '}
                  (ou dados públicos de utilidade comunitária, como a escala oficial de plantão
                  de farmácias). Solicitações de atualização ou remoção podem ser feitas pelo
                  canal oficial abaixo.
                </p>
              </section>
            </>
          ) : (
            <>
              <section className="space-y-1.5">
                <h3 className="text-sm font-bold text-white">
                  1. Natureza Informativa da Vitrine
                </h3>
                <p>
                  O <strong className="text-white">Achou Local</strong> atua exclusivamente como
                  uma <strong className="text-white">vitrine comercial informativa</strong> no
                  mapa da cidade. Não realizamos vendas, cobranças, intermediação financeira ou
                  processamento de pagamentos dentro do aplicativo — todo atendimento e
                  negociação são direcionados diretamente para o{' '}
                  <strong className="text-white">WhatsApp oficial do lojista</strong> ou canal
                  presencial informado.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="text-sm font-bold text-white">
                  2. Veracidade das Ofertas (Código de Defesa do Consumidor)
                </h3>
                <p>
                  Nos termos do <strong className="text-white">Código de Defesa do Consumidor (Lei nº 8.078/1990)</strong>,
                  todo anunciante é integralmente responsável pela veracidade, clareza e
                  cumprimento das ofertas, preços, descontos, prazos de validade, condições de
                  entrega e disponibilidade de estoque anunciados nas vitrines, encartes e
                  banners. Propaganda enganosa ou informações falsas sujeitam o anúncio à
                  remoção imediata.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="text-sm font-bold text-white">
                  3. Conteúdos e Anúncios Proibidos
                </h3>
                <p>
                  É estritamente proibido publicar ou enviar textos, fotos, vídeos ou banners
                  contendo:{' '}
                  <strong className="text-white">
                    conteúdo impróprio, ofensivo, discriminatório ou violento; apostas, jogos
                    de azar ou cassinos online; produtos ou serviços ilícitos;
                  </strong>{' '}
                  links externos suspeitos ou qualquer material fora das diretrizes comerciais
                  locais. Anúncios devem conter oferta real, identificação do comércio e link
                  direto para a vitrine interna ou WhatsApp oficial.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="text-sm font-bold text-white">
                  4. Direitos Autorais e Autorização de Imagens
                </h3>
                <p>
                  O estabelecimento declara possuir <strong className="text-white">direitos autorais ou autorização expressa de uso</strong>{' '}
                  de todas as fotos, logotipos, banners, marcas e imagens de produtos enviados
                  à plataforma, respondendo por eventuais reclamações de terceiros decorrentes
                  de uso não autorizado. Lojas sem atendimento presencial podem utilizar a
                  modalidade <em>Só Delivery</em> para preservar a privacidade residencial.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="text-sm font-bold text-white">
                  5. Análise Prévia e Moderação sem Aviso Prévio
                </h3>
                <p>
                  Todo conteúdo enviado (cadastros, fotos e banners) entra inicialmente como{' '}
                  <strong className="text-white">Pendente de Aprovação</strong> e passa por
                  análise da administração do Achou Local. A plataforma reserva-se o direito de{' '}
                  <strong className="text-white">
                    recusar, pausar ou remover imediatamente anúncios, banners e fotos sem
                    aviso prévio
                  </strong>{' '}
                  sempre que identificar violação destas regras, risco aos usuários ou
                  descumprimento legal.
                </p>
              </section>
            </>
          )}

          {/* Canal Oficial de Privacidade / Remoção */}
          <section className="rounded-xl bg-slate-900/90 border border-cyan-400/25 p-4 space-y-2.5">
            <div>
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#00D2FF]">
                Canal Oficial de Privacidade / Remoção
              </h3>
              <p className="mt-0.5 text-[11.5px] text-slate-400">
                Para dúvidas sobre LGPD, atualização de dados ou solicitação de remoção imediata
                de conteúdo, utilize um dos canais oficiais do Achou Local:
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              {email ? (
                <a
                  href={`mailto:${email}`}
                  className="flex-1 min-h-[38px] px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/15 text-xs font-semibold text-white inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <Mail className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                  <span className="truncate">{email}</span>
                </a>
              ) : (
                <span className="flex-1 min-h-[38px] px-3 rounded-xl bg-slate-950 border border-white/10 text-xs text-slate-500 inline-flex items-center justify-center">
                  E-mail oficial não configurado
                </span>
              )}

              {waUrl ? (
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 min-h-[38px] px-3 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-xs font-bold text-white inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{waDisplay}</span>
                </a>
              ) : (
                <span className="flex-1 min-h-[38px] px-3 rounded-xl bg-slate-950 border border-white/10 text-xs text-slate-500 inline-flex items-center justify-center">
                  WhatsApp oficial não configurado
                </span>
              )}
            </div>
          </section>
        </div>

        <div className="shrink-0 px-4 sm:px-6 py-3 bg-[#0F172A] border-t border-white/10 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[36px] px-5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/15 text-xs font-bold text-white cursor-pointer"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
}
