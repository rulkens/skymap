/** What `readyRecord` remembers for one row and channel: the declared keys and ready views behind its record. */
export type ReadyRecordEntry = { keys: string[]; views: object[]; record: object };
