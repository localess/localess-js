export enum TranslationUpdateType {
  ADD_MISSING = 'add-missing',
  UPDATE_EXISTING = 'update-existing',
  /** Deletes keys absent from the file entirely — every locale's value. Only with the default locale's file. */
  DELETE_MISSING_KEY = 'delete-missing-key',
}

export enum TranslationFileFormat {
  FLAT = 'flat',
  NESTED = 'nested',
}

/** The answer of every Management API translation action (create, update, delete). */
export type TranslationActionResponse = {
  /** e.g. "2 keys created", "No keys deleted". */
  message: string;
  /** The keys written, in the order sent. */
  keys: string[];
  /** The keys sent but not written (already there, unknown, unchanged, or changed concurrently since the read). */
  skipped: string[];
};
