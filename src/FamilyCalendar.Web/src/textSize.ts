import { useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { useLayoutEffect } from 'react'
import { api, hasAccount, type TextSize } from './api'
import { meQuery } from './me'

/** In the order they are offered, with the names the person sees. */
export const textSizes: [TextSize, string][] = [
  ['small', 'Mała'],
  ['standard', 'Standardowa'],
  ['large', 'Duża'],
  ['extraLarge', 'Bardzo duża'],
]

/** Scales the whole app to the size of the Account; without one, the size set on the phone holds. */
export function useTextSizeOnScreen(textSize: TextSize | undefined) {
  // Before the browser paints, so that the text never jumps from one size to the other.
  useLayoutEffect(() => {
    if (!textSize) return
    const root = document.documentElement
    root.dataset.textSize = textSize
    return () => void delete root.dataset.textSize
  }, [textSize])
}

function show(client: QueryClient, textSize: TextSize) {
  client.setQueryData(meQuery.queryKey, (me) => (hasAccount(me) ? { ...me, textSize } : me))
}

/** Counts the choices, also across visits to the settings, to tell the last one from the rest. */
let choices = 0

/** Shows the new size at once and saves it; if saving fails, the size before comes back. */
export function useChooseTextSize() {
  const client = useQueryClient()
  const mutation = useMutation({
    // One after another, so that the last choice is also the last one saved.
    scope: { id: 'textSize' },
    mutationFn: ({ textSize }: { textSize: TextSize; before: TextSize; choice: number }) =>
      api.chooseTextSize(textSize),
    onError: (_, { textSize, before }) => {
      // Unless another choice is already showing.
      const me = client.getQueryData(meQuery.queryKey)
      if (hasAccount(me) && me.textSize === textSize) show(client, before)
    },
    // Only after the last one: what the Account says before then would hide a choice still being saved.
    onSettled: (_, __, { choice }) => {
      if (choice === choices) void client.invalidateQueries(meQuery)
    },
  })
  const choose = (textSize: TextSize, before: TextSize) => {
    show(client, textSize)
    mutation.mutate({ textSize, before, choice: ++choices })
  }
  return { choose, error: mutation.error }
}
