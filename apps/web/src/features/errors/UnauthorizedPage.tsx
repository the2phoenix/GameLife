import { ErrorView } from '../../ui/components/ErrorView';
import { getHttpErrorCopy } from './errorCopy';

interface UnauthorizedPageProps {
  mode: 'unauthorized' | 'forbidden';
}

export function UnauthorizedPage({ mode }: UnauthorizedPageProps) {
  const copy = getHttpErrorCopy(mode === 'unauthorized' ? 401 : 403);

  return (
    <ErrorView
      badge={copy.badge}
      title={copy.title}
      message={copy.message}
      tone={copy.tone}
      primaryAction={{ label: 'Go to Today', to: '/' }}
      secondaryAction={{ label: 'Reload app', onClick: () => window.location.reload() }}
    />
  );
}
