/** Menggabungkan semua penyedia menjadi satu daftar model. */
import type { Model, ModelList } from '../../../shared/api.ts'
import { ProviderError, type Provider } from './provider.ts'

async function describe(provider: Provider): Promise<Model[]> {
  return (await provider.models()).map((model) => ({
    ...model,
    id: `${provider.id}/${model.id}`,
    provider: provider.name,
    language_model: provider.languageModel,
    credits: provider.credits,
  }))
}

export class Registry {
  readonly #providers: Provider[]

  constructor(providers: Provider[]) {
    this.#providers = providers
  }

  async list(): Promise<ModelList> {
    const unreachable: string[] = []
    const groups = await Promise.all(this.#providers.map(async (provider) => {
      try {
        return await describe(provider)
      } catch (error) {
        if (!(error instanceof ProviderError)) throw error
        unreachable.push(provider.name)
        return []
      }
    }))
    return { models: groups.flat(), unreachable }
  }

  /** Hanya model yang ada di daftar yang bisa dipakai, bukan nama sembarang dari peramban. */
  async find(id: string): Promise<{ model: Model; provider: Provider; name: string } | null> {
    const provider = this.#providers.find((candidate) => id.startsWith(`${candidate.id}/`))
    const model = provider && (await describe(provider)).find((candidate) => candidate.id === id)
    return model ? { model, provider, name: id.slice(provider.id.length + 1) } : null
  }
}
