import { isRouteErrorResponse, useRouteError } from 'react-router-dom';
import { ErrorView } from '../../ui/components/ErrorView';
import { getHttpErrorCopy } from './errorCopy';

export function RouteErrorPage() {
  const error = useRouteError();
  const status = isRouteErrorResponse(error) ? error.status : null;
  const copy = getHttpErrorCopy(status);

  const isNotFound = status === 404;

  return (
    <ErrorView
      badge={copy.badge}
      title={copy.title}
      message={copy.message}
      tone={copy.tone}
      fullScreen
      primaryAction={
        isNotFound
          ? { label: 'Go to Today', to: '/' }
          : { label: copy.primaryLabel, onClick: () => window.location.reload() }
      }
      secondaryAction={isNotFound ? undefined : { label: 'Go to Today', to: '/' }}
    />
  );
}
