import { TriangleAlertIcon } from 'lucide-react'
import { Component, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'

const TEXT = {
  title: 'Something went wrong',
  body: 'This screen could not be shown. Your data is safe. Reload to try again.',
  reload: 'Reload',
}

export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  override render() {
    if (!this.state.failed) return this.props.children

    return (
      <div role="alert" className="flex flex-col items-center gap-3 p-10 text-center">
        <TriangleAlertIcon className="size-8 text-destructive" aria-hidden />
        <h2 className="text-base font-medium">{TEXT.title}</h2>
        <p className="max-w-sm text-muted-foreground">{TEXT.body}</p>
        <Button onClick={() => window.location.reload()}>{TEXT.reload}</Button>
      </div>
    )
  }
}
