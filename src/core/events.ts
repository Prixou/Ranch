/** Diffuseur d'événements typé : `Events` associe chaque nom d'événement à sa charge utile. */
export class EventBus<Events extends object> {
  private readonly handlers = new Map<keyof Events, Set<(payload: never) => void>>();

  /** Abonne `handler` et renvoie la fonction de désabonnement. */
  on<Name extends keyof Events>(name: Name, handler: (payload: Events[Name]) => void): () => void {
    const set = this.handlers.get(name) ?? new Set();
    this.handlers.set(name, set);
    set.add(handler);
    return () => set.delete(handler);
  }

  emit<Name extends keyof Events>(name: Name, payload: Events[Name]): void {
    for (const handler of [...(this.handlers.get(name) ?? [])]) {
      // Un abonné défaillant (panneau d'interface, etc.) ne doit jamais interrompre la partie.
      try {
        (handler as (payload: Events[Name]) => void)(payload);
      } catch (error) {
        console.error(`Erreur dans un abonné à « ${String(name)} »`, error);
      }
    }
  }
}
