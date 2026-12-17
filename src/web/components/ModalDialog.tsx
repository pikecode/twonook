import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { t } from '@shared/i18n';
import type { Lang } from '@shared/protocol';
import { X } from 'lucide-react';

interface ModalDialogProps {
  lang: Lang;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  maxWidthClass?: string;
  closeDisabled?: boolean;
  onClose: () => void;
  children: React.ReactNode;
}

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function ModalDialog({
  lang,
  title,
  subtitle,
  maxWidthClass = 'max-w-md',
  closeDisabled = false,
  onClose,
  children,
}: ModalDialogProps) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = closeDisabled ? () => {} : onClose;

  // Mount-only effect so live 2.4s room updates NEVER steal focus from modal inputs!
  useEffect(() => {
    const prevFocus = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialogRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCloseRef.current();
        return;
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
        ).filter((el) => el.offsetParent !== null);
        if (focusables.length === 0) {
          e.preventDefault();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey) {
          if (document.activeElement === first || document.activeElement === dialogRef.current) {
            e.preventDefault();
            last.focus();
          }
        } else if (document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
      prevFocus?.focus?.();
    };
  }, []);

  const content = (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-2.5 sm:p-4 bg-black/50 backdrop-blur-xs"
      onClick={() => onCloseRef.current()}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`nook-card w-full ${maxWidthClass} rounded-[24px] p-5 sm:p-6 space-y-4 max-h-[85vh] overflow-y-auto safe-pb outline-none`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 id={titleId} className="font-serif-editorial text-lg sm:text-xl font-semibold">
              {title}
            </h3>
            {subtitle && (
              <div className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                {subtitle}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => onCloseRef.current()}
            disabled={closeDisabled}
            aria-label={t(lang, '关闭窗口', 'Close dialog')}
            className="w-11 h-11 -mr-1.5 -mt-1.5 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition-colors disabled:opacity-50"
            style={{ backgroundColor: 'var(--bg-muted)', color: 'var(--ink-soft)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {children}
      </div>
    </div>
  );

  if (typeof document === 'undefined') return content;
  return createPortal(content, document.body);
}
