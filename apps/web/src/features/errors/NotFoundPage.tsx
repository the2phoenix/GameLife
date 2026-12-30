import { useLocation } from 'react-router-dom';
import { ErrorView } from '../../ui/components/ErrorView';
import { getHttpErrorCopy } from './errorCopy';

interface NotFoundPageProps {
  fullScreen?: boolean;
}

export function NotFoundPage({ fullScreen = false }: NotFoundPageProps) {
  const location = useLocation();
  const copy = getHttpErrorCopy(404);

  return (
    <ErrorView
      badge={copy.badge}
      title={copy.title}
      message={copy.message}
      tone={copy.tone}
      primaryAction={{ label: 'Go to Today', to: '/' }}
      secondaryAction={{ label: 'Open Progress', to: '/progress' }}
      fullScreen={fullScreen}
      footer={
        location.pathname !== '/' ? (
          <span className="numerals break-all">Path: {location.pathname}</span>
        ) : undefined
      }
    />
  );
}
