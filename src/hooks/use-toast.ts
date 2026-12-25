
import { toast as sonnerToast } from "sonner"

// Definição simplificada dos tipos para o toast
export type ToastProps = {
  title?: React.ReactNode
  description?: React.ReactNode
  action?: React.ReactNode | { label: string; onClick: () => void }
  duration?: number
  variant?: "default" | "destructive"
}

// Wrapper para a função toast do sonner
export function toast(props: ToastProps) {
  const { title, description, action, variant, duration } = props
  const isButton = !!action && typeof action === 'object' && 'label' in (action as object) && 'onClick' in (action as object)
  
  return sonnerToast(title as string, {
    description: description,
    duration,
    action: isButton
      ? { label: (action as { label: string }).label, onClick: (action as { onClick: () => void }).onClick }
      : action ? {
        label: typeof action === 'string' ? action : 'Ok',
        onClick: () => {}
      } : undefined,
    className: variant === "destructive" ? "destructive" : undefined
  })
}

// Hook para manter compatibilidade com código existente
export function useToast() {
  return {
    toast,
    dismiss: sonnerToast.dismiss
  }
}
