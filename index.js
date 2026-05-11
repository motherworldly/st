// Scroll Lock Extension for SillyTavern
// Keeps the chat anchored to the bottom when the textarea expands,
// and re-locks to bottom when you scroll down to the bottom manually.

(function () {
    'use strict';

    const EXT_NAME = 'scroll-lock';
    const CHAT_SELECTOR = '#chat';          // SillyTavern's main chat container
    const INPUT_SELECTOR = '#send_textarea'; // The message textarea

    let isLockedToBottom = true;   // Whether we should auto-scroll to bottom
    let resizeObserver = null;
    let isUserScrolling = false;
    let scrollTimeout = null;

    // ── Helpers ──────────────────────────────────────────────────────────────

    function getChat() {
        return document.querySelector(CHAT_SELECTOR);
    }

    function getInput() {
        return document.querySelector(INPUT_SELECTOR);
    }

    /** Returns true when the chat is scrolled to (or very near) the bottom */
    function isAtBottom(el, threshold = 40) {
        return el.scrollHeight - el.scrollTop - el.clientHeight <= threshold;
    }

    /** Instantly scroll the chat to the very bottom */
    function scrollToBottom(el, smooth = false) {
        el.scrollTo({
            top: el.scrollHeight,
            behavior: smooth ? 'smooth' : 'instant',
        });
    }

    // ── Core logic ────────────────────────────────────────────────────────────

    /**
     * Called whenever the textarea changes size.
     * If we're locked, keep the chat pinned to the bottom.
     */
    function onInputResize() {
        if (!isLockedToBottom) return;
        const chat = getChat();
        if (chat) scrollToBottom(chat);
    }

    /**
     * Track user scroll intent.
     * - Scrolling up  → unlock (let user read history)
     * - Scrolling back to bottom → re-lock
     */
    function onChatScroll() {
        const chat = getChat();
        if (!chat) return;

        // Debounce: wait until scrolling settles
        clearTimeout(scrollTimeout);

        // If we're programmatically scrolling don't react
        if (isUserScrolling) return;

        scrollTimeout = setTimeout(() => {
            if (isAtBottom(chat)) {
                isLockedToBottom = true;
            } else {
                isLockedToBottom = false;
            }
        }, 100);
    }

    /**
     * When the user starts typing, lock back to bottom.
     */
    function onInputFocus() {
        const chat = getChat();
        if (!chat) return;
        isLockedToBottom = true;
        scrollToBottom(chat);
    }

    // ── MutationObserver: new messages ────────────────────────────────────────

    let mutationObserver = null;

    function startMutationObserver() {
        const chat = getChat();
        if (!chat || mutationObserver) return;

        mutationObserver = new MutationObserver(() => {
            if (isLockedToBottom) {
                isUserScrolling = true;
                scrollToBottom(getChat());
                requestAnimationFrame(() => { isUserScrolling = false; });
            }
        });

        mutationObserver.observe(chat, { childList: true, subtree: true });
    }

    // ── ResizeObserver: textarea height changes ───────────────────────────────

    function startResizeObserver() {
        const input = getInput();
        if (!input || resizeObserver) return;

        resizeObserver = new ResizeObserver(onInputResize);
        resizeObserver.observe(input);
    }

    // ── Boot: wait for ST to render the UI ───────────────────────────────────

    function attachListeners() {
        const chat = getChat();
        const input = getInput();

        if (!chat || !input) {
            // ST hasn't rendered yet; retry shortly
            setTimeout(attachListeners, 500);
            return;
        }

        chat.addEventListener('scroll', onChatScroll, { passive: true });
        input.addEventListener('focus', onInputFocus);
        input.addEventListener('input', onInputResize);   // typing changes height

        startResizeObserver();
        startMutationObserver();

        console.log(`[${EXT_NAME}] Scroll-lock extension loaded ✓`);
    }

    // ── SillyTavern extension entry-point ─────────────────────────────────────
    // ST calls jQuery(document).ready automatically, but extensions can also
    // just self-start; we wait for DOMContentLoaded as a safe baseline.

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', attachListeners);
    } else {
        attachListeners();
    }

    // Expose a small public API so you can toggle from the browser console:
    // scrollLockExt.lock()   → force-lock to bottom
    // scrollLockExt.unlock() → let chat float freely
    window.scrollLockExt = {
        lock() {
            isLockedToBottom = true;
            const chat = getChat();
            if (chat) scrollToBottom(chat, true);
        },
        unlock() {
            isLockedToBottom = false;
        },
        status() {
            return isLockedToBottom ? 'locked' : 'unlocked';
        },
    };
})();
