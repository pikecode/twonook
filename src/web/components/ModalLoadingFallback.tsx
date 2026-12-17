export function ModalLoadingFallback() {
  return (
    <div
      role="status"
      aria-busy="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/35 backdrop-blur-xs"
    >
      <div
        className="w-12 h-12 rounded-2xl flex items-center justify-center shadow-lg animate-pulse"
        style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-warm)' }}
      >
        <div
          className="w-5 h-5 rounded-full border-2 border-t-transparent animate-spin"
          style={{ borderColor: 'var(--sage)', borderTopColor: 'transparent' }}
        />
      </div>
    </div>
  );
}
