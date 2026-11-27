"use client";

// Pop-up windows: a framed game window over the dimmed page, with a title bar, a body
// and an optional row of actions along the bottom. Esc, Close or a click outside closes
// one. They are native <dialog>s, so focus stays inside and the page behind is inert.
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, type ReactNode, type RefObject } from "react";

/** How wide the window is: "small" for a question or a few fields, "large" for a full form. */
export type PopupSize = "small" | "medium" | "large";

/**
 * Open a dialog. Focus goes to the field marked data-autofocus (or autofocus) if there
 * is one, and otherwise to the window itself, so no button is ringed before you have
 * touched a key. React writes the autofocus attribute only into the server's HTML, not
 * into a form it rebuilds after a save, so the pop-up forms carry data-autofocus too.
 */
function open(dialog: HTMLDialogElement | null) {
  if (!dialog || dialog.open) return;
  dialog.showModal();
  const field = dialog.querySelector<HTMLElement>("[data-autofocus], [autofocus]");
  (field ?? dialog).focus();
}

type WindowProps = {
  title: string;
  size?: PopupSize;
  /** Links or buttons shown along the bottom, right-aligned: where to go next from here. */
  footer?: ReactNode;
  children: ReactNode;
};

function PopupWindow({
  dialog,
  title,
  size = "medium",
  footer,
  onClose,
  closeOnSubmit,
  children,
}: WindowProps & {
  dialog: RefObject<HTMLDialogElement | null>;
  onClose?: () => void;
  closeOnSubmit?: boolean;
}) {
  return (
    <dialog
      ref={dialog}
      className="popup"
      tabIndex={-1}
      data-size={size}
      // React passes a close up from a pop-up opened inside this one (a category picker): only this one's own counts.
      onClose={(event) => event.target === event.currentTarget && onClose?.()}
      // A click on the dimmed page lands on the dialog itself, not on anything inside it.
      onClick={(event) => event.target === event.currentTarget && event.currentTarget.close()}
      onSubmit={closeOnSubmit ? (event) => event.currentTarget.close() : undefined}
    >
      <div className="window popup-window">
        <header className="popup-head">
          <h2>{title}</h2>
          <button type="button" className="popup-close" data-sfx="page" onClick={() => dialog.current?.close()}>
            Close <kbd>Esc</kbd>
          </button>
        </header>
        <div className="popup-body">{children}</div>
        {footer && <footer className="popup-foot">{footer}</footer>}
      </div>
    </dialog>
  );
}

/** A button that opens its children in a pop-up. */
export function Popup({
  label,
  className = "btn",
  closeOnSubmit,
  ...window
}: WindowProps & {
  label: ReactNode;
  /** The button's classes: "menu-item" inside a menu, "btn" elsewhere. */
  className?: string;
  /** Close as soon as a form inside is sent: for forms whose result shows on the page behind. */
  closeOnSubmit?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" className={className} data-sfx="confirm" aria-haspopup="dialog" onClick={() => open(dialog.current)}>
        {label}
      </button>
      <PopupWindow dialog={dialog} closeOnSubmit={closeOnSubmit} {...window} />
    </>
  );
}

/**
 * A pop-up that is open because of where the page is, for example /accounts?move=1.
 * Closing it goes to `closeHref`. A form inside that sends you elsewhere just takes it away.
 */
export function RoutePopup({ closeHref, ...window }: WindowProps & { closeHref: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  /** False while the pop-up is being taken off the page, when closing must not navigate. */
  const shown = useRef(false);

  useEffect(() => {
    const element = dialog.current;
    shown.current = true;
    open(element);
    // Leaving the page takes the dialog with it. It is not closed by hand here: its close
    // event arrives late, and in development React mounts twice, so it would look like a real close.
    return () => {
      shown.current = false;
    };
  }, []);

  return <PopupWindow dialog={dialog} onClose={() => shown.current && router.replace(closeHref, { scroll: false })} {...window} />;
}

/**
 * A pop-up that arrives with the page and opens in the browser when the address carries
 * `param` (for example /accounts?move=1), with no trip to the server. A PopupLink opens
 * it; a page that comes back from the server with the parameter set, as after a form
 * error, shows it open too. Closing it puts the address back to `closeHref`, or just takes the parameter off.
 */
export function ParamPopup({ param, closeHref, ...window }: WindowProps & { param: string; closeHref?: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const wanted = useSearchParams().has(param);

  useEffect(() => {
    const element = dialog.current;
    if (wanted) open(element);
    else if (element?.open) element.close();
  }, [wanted]);

  return (
    <PopupWindow
      dialog={dialog}
      // Closed by Esc, Close or a click outside: the address follows. Closed because the address changed: nothing to do.
      onClose={() => {
        const query = new URLSearchParams(location.search);
        if (!query.has(param)) return;
        // Without a `closeHref`, the address just loses what opened the pop-up.
        query.delete(param);
        query.delete("error");
        history.replaceState(null, "", closeHref ?? `${location.pathname}${query.size ? `?${query}` : ""}`);
      }}
      {...window}
    />
  );
}

/** A link that opens a ParamPopup by changing the address in place. It still works as a plain link. */
export function PopupLink({
  href,
  className = "menu-item",
  replace,
  label,
  kind,
  children,
}: {
  href: string;
  className?: string;
  /** Take the place of the address instead of adding to the history: for moving from one pop-up to another. */
  replace?: boolean;
  /** An accessible name, when the content does not say what opens. */
  label?: string;
  /** Sets data-kind, which entry cards are coloured by. */
  kind?: string;
  children: ReactNode;
}) {
  return (
    <a
      href={href}
      className={className}
      data-sfx="confirm"
      aria-haspopup="dialog"
      aria-label={label}
      data-kind={kind}
      onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
        event.preventDefault();
        if (replace) history.replaceState(null, "", href);
        else history.pushState(null, "", href);
      }}
    >
      {children}
    </a>
  );
}

/** Cancel, inside a pop-up: closes the pop-up it sits in. */
export function PopupCancel({ children = "Cancel" }: { children?: ReactNode }) {
  return (
    <button type="button" className="btn" data-sfx="page" onClick={(event) => event.currentTarget.closest("dialog")?.close()}>
      {children}
    </button>
  );
}

/** A titled part of a pop-up's body, with an optional figure at the right of the title. */
export function PopupSection({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="popup-section">
      <h3>
        {title}
        {aside && <span>{aside}</span>}
      </h3>
      {children}
    </section>
  );
}
