import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { api } from './api'
import { newId } from './newId'
import { LogOutButton } from './LogOutButton'
import { useRefreshMe } from './me'
import { explain } from './messages'
import { Button } from './ui/Button'
import { Field, Form, FormError } from './ui/Form'
import { Screen } from './ui/Screen'

export function CreateFamilyScreen() {
  // The same id in every attempt: the first one may have worked even though its answer got lost.
  const [id] = useState(newId)
  const [name, setName] = useState('')
  const [memberName, setMemberName] = useState('')
  const [errors, setErrors] = useState<{ name?: string; memberName?: string }>({})
  const create = useMutation({ mutationFn: api.createFamily, onSuccess: useRefreshMe() })

  const submit = () => {
    const family = { id, name: name.trim(), memberName: memberName.trim() }
    setErrors({
      ...(!family.name && { name: 'Wpisz nazwę, np. Nowakowie.' }),
      ...(!family.memberName && { memberName: 'Wpisz swoje imię.' }),
    })
    if (family.name && family.memberName) create.mutate(family)
  }

  return (
    <Screen title="Załóż rodzinę">
      <p>Rodzina ma jeden wspólny kalendarz. Widzą go tylko jej członkowie.</p>
      <Form errors={errors} busy={create.isPending} onSubmit={submit}>
        <Field label="Nazwa rodziny" maxLength={60} value={name} error={errors.name} onChange={setName} />
        <Field
          label="Twoje imię"
          autoComplete="given-name"
          maxLength={40}
          value={memberName}
          error={errors.memberName}
          onChange={setMemberName}
        />
        {create.isError && <FormError>{explain(create.error)}</FormError>}
        <Button type="submit" busy={create.isPending}>
          Załóż rodzinę
        </Button>
      </Form>
      <div className="more-actions">
        <LogOutButton />
      </div>
    </Screen>
  )
}
