import type { CreatureLocation, CreatureRecord } from '../core/types';

/** Registre de toutes les créatures du joueur, au ranch comme en réserve. */
export class Roster {
  private records = new Map<string, CreatureRecord>();

  get all(): CreatureRecord[] {
    return [...this.records.values()];
  }

  in(location: CreatureLocation): CreatureRecord[] {
    return this.all.filter((record) => record.location === location);
  }

  find(uid: string | null): CreatureRecord | undefined {
    return uid === null ? undefined : this.records.get(uid);
  }

  add(record: CreatureRecord): void {
    this.records.set(record.uid, record);
  }

  remove(uid: string): void {
    this.records.delete(uid);
  }

  replaceAll(records: readonly CreatureRecord[]): void {
    this.records = new Map(records.map((record) => [record.uid, record]));
  }
}
