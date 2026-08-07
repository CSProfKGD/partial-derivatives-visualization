import katex from 'katex'

interface MathExpressionProps {
  readonly expression: string
  readonly className?: string
}

export function MathExpression({ expression, className }: MathExpressionProps) {
  return (
    <span
      className={className}
      dangerouslySetInnerHTML={{
        __html: katex.renderToString(expression, {
          throwOnError: false,
          strict: false,
          output: 'htmlAndMathml',
        }),
      }}
    />
  )
}
