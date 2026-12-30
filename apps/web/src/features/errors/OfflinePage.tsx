import { ErrorView } from '../../ui/components/ErrorView';

export function OfflinePage() {
  return (
    <ErrorView
      badge="Offline"
      title="No internet connection"
      message="You can still open Today and log offline. Everything will sync automatically when you're back online."
      tone="warning"
      primaryAction={{ label: 'Go to Today', to: '/' }}
      secondaryAction={{ label: 'Try again', onClick: () => window.location.reload() }}
    />
  );
}
