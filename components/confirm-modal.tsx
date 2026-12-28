import { type RefObject, useId } from "react";
import type { LanguageCode } from "@/lib/config/languages";
import { uiText } from "@/lib/ui-text";
import { OutlineButton, SolidButton } from "./button";

/**
 * Asks before something that is hard to take back. Opened with `ref.current.showModal()`.
 * Escape, a tap beside it and Cancel all leave everything as it was.
 */
export function ConfirmModal({
  ref,
  ui,
  question,
  note,
  action,
  onConfirm,
}: {
  ref: RefObject<HTMLDialogElement | null>;
  ui: LanguageCode;
  question: string;
  /** What will happen, or what won't. */
  note: string;
  /** What the button that does it says. */
  action: string;
  onConfirm: () => void;
}) {
  const { t } = uiText(ui);
  const id = useId();
  const close = () => ref.current!.close();
  return (
    <dialog
      ref={ref}
      role="alertdialog"
      aria-labelledby={`${id}-question`}
      aria-describedby={`${id}-note`}
      // Only the space around the box is the dialog itself.
      onClick={(event) => event.target === event.currentTarget && close()}
      className="modal page m-auto w-[calc(100%-2*var(--spacing-gutter))] max-w-md rounded-control border-[1.5px] border-rule text-left text-body font-normal"
    >
      <div className="p-gutter">
        <h2 id={`${id}-question`} className="font-reading text-section font-medium text-balance wrap-break-word">
          {question}
        </h2>
        <p id={`${id}-note`} className="mt-2 text-muted">
          {note}
        </p>
        {/* Cancel comes first, so it has the focus when the box opens. */}
        <div className="mt-6 flex flex-wrap gap-2.5">
          <OutlineButton onClick={close} className="flex-1">
            {t.cancel}
          </OutlineButton>
          <SolidButton
            onClick={() => {
              close();
              onConfirm();
            }}
            className="flex-1"
          >
            {action}
          </SolidButton>
        </div>
      </div>
    </dialog>
  );
}
