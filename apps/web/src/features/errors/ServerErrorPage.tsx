import { ErrorView } from '../../ui/components/ErrorView';
import { getHttpErrorCopy } from './errorCopy';

interface ServerErrorPageProps {
  status?: 429 | 500 | 503;
}

export function ServerErrorPage({ status = 500 }: ServerErrorPageProps) {
  const copy = getHttpErrorCopy(status);

  return (
    <ErrorView
      badge={copy.badge}
      title={copy.title}
      message={copy.message}
      tone={copy.tone}
      primaryAction={{ label: copy.primaryLabel, onClick: () => window.location.reload() }}
      secondaryAction={{ label: 'Go to Today', to: '/' }}
    />
  );
}
