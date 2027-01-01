// Lays comments out as the YouTube app does. All of it is the site's own markup.
(() => {
    const style = document.createElement('style');
    style.textContent = `
        .YtmCommentRendererContent { position: relative; }
        .YtmCommentRendererHeader { display: flex !important; justify-content: flex-start !important; align-items: baseline; padding-right: 36px; }
        .YtmCommentRendererTitle { flex: 0 1 auto !important; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .YtmCommentRendererTitle, .YtmCommentRendererPublishedTime { color: #aaa !important; }
        .YtmCommentRendererPublishedTime { flex: none; margin: 0 !important; }
        .YtmCommentRendererPublishedTime::before { content: '•'; margin: 0 4px; }
        .YtmCommentRendererMenu { position: absolute !important; top: -10px; right: -6px; }
        .YtmCommentRendererIconContainer { width: 32px !important; }
        .YtmCommentRendererIconContainer .ytProfileIconHost,
        .YtmCommentRendererIconContainer img { width: 28px !important; height: 28px !important; }
        .YtmCommentRendererExpand button { height: 24px !important; }
        ytm-comment-thread-renderer > ytm-comment-renderer { padding-bottom: 0 !important; }
        ytm-comment-thread-renderer > ytm-comment-replies-renderer { margin-top: 0 !important; margin-left: 38px !important; }
        ytm-comment-thread-renderer { padding-bottom: 0 !important; }
    `;
    const add = () => document.documentElement.appendChild(style);
    if (document.documentElement) add();
    else document.addEventListener('DOMContentLoaded', add);
})();
