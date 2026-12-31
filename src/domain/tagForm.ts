import type { FormInstance } from "antd";
import type { AudioTrack, CustomTag, TagForm } from "../app/types";

export type EditableTagField =
  | "title" | "artist" | "album" | "albumArtist" | "year" | "trackNumber" | "discNumber"
  | "genre" | "language" | "composer" | "lyricist" | "copyright" | "rating" | "comment"
  | "lyrics"
  | "replayGainTrackGain" | "replayGainTrackPeak" | "replayGainAlbumGain" | "replayGainAlbumPeak";

/** Fields listed in the drawer's "changed fields" block, in display order. */
export const TAG_UNDO_FIELDS: EditableTagField[] = [
  "title", "artist", "album", "albumArtist", "year", "trackNumber", "discNumber",
  "genre", "language", "composer", "lyricist", "copyright", "rating", "comment", "lyrics",
  "replayGainTrackGain", "replayGainTrackPeak", "replayGainAlbumGain", "replayGainAlbumPeak",
];

const TEXT_FIELDS: EditableTagField[] = [
  "title", "artist", "album", "albumArtist", "year", "language", "composer", "lyricist",
  "copyright", "comment", "lyrics",
  "replayGainTrackGain", "replayGainTrackPeak", "replayGainAlbumGain", "replayGainAlbumPeak",
];

const NUMBER_FIELDS: EditableTagField[] = ["trackNumber", "discNumber", "rating"];

function draftValue(values: Partial<TagForm>, field: EditableTagField) {
  if (TEXT_FIELDS.includes(field)) return String(values[field] ?? "");
  if (NUMBER_FIELDS.includes(field)) return values[field];
  if (field === "genre") return splitGenreValues(String(values.genre ?? "")).join(";");
  return "";
}

function storedValue(original: AudioTrack, field: EditableTagField) {
  const record = original as unknown as Record<string, unknown>;
  if (TEXT_FIELDS.includes(field)) return String(record[field] ?? "");
  if (NUMBER_FIELDS.includes(field)) return record[field];
  if (field === "genre") return splitGenreValues(original.genre).join(";");
  return "";
}

/** i18n label keys for the fields listed in the changed-fields block. */
export const TAG_FIELD_LABEL_KEYS: Record<EditableTagField, string> = {
  title: "details.titleField",
  artist: "details.artist",
  album: "details.album",
  albumArtist: "details.albumArtist",
  year: "details.year",
  trackNumber: "details.track",
  discNumber: "details.disc",
  genre: "details.genre",
  language: "details.language",
  composer: "details.composer",
  lyricist: "details.lyricist",
  copyright: "details.copyright",
  rating: "details.rating",
  comment: "details.comment",
  lyrics: "details.lyrics",
  replayGainTrackGain: "details.replayGainTrackGain",
  replayGainTrackPeak: "details.replayGainTrackPeak",
  replayGainAlbumGain: "details.replayGainAlbumGain",
  replayGainAlbumPeak: "details.replayGainAlbumPeak",
};

/** Fields whose draft value differs from the last successful read. */
export function changedTagFields(values: Partial<TagForm>, original: AudioTrack): EditableTagField[] {
  return TAG_UNDO_FIELDS.filter((field) => draftValue(values, field) !== storedValue(original, field));
}

/** Restore one field to the value read from the file. */
export function undoTagField(form: FormInstance<TagForm>, field: EditableTagField, original: AudioTrack) {
  if (TEXT_FIELDS.includes(field)) {
    form.setFieldsValue({ [field]: (original as unknown as Record<string, unknown>)[field] ?? "" });
  } else if (NUMBER_FIELDS.includes(field)) {
    form.setFieldsValue({ [field]: (original as unknown as Record<string, unknown>)[field] });
  } else if (field === "genre") {
    form.setFieldsValue({ genre: splitGenreValues(original.genre) });
  }
}

/** Restore every editable field to the value read from the file. */
export function resetTagForm(form: FormInstance<TagForm>, original: AudioTrack) {
  const values: Record<string, unknown> = {};
  for (const field of TEXT_FIELDS) values[field] = String((original as unknown as Record<string, unknown>)[field] ?? "");
  for (const field of NUMBER_FIELDS) values[field] = (original as unknown as Record<string, unknown>)[field];
  values.genre = splitGenreValues(original.genre);
  form.setFieldsValue(values as Partial<TagForm>);
}

export type CustomTagChange = { kind: "added" | "removed" | "modified"; key: string; originalValues?: string[]; currentValues?: string[] };

function tagValues(tag: CustomTag) {
  return tag.values.join("\n");
}

/** Custom tag edits listed by change content instead of as one field. */
export function changedCustomTags(current: readonly CustomTag[], original: readonly CustomTag[]): CustomTagChange[] {
  const currentByName = new Map(current.map((tag) => [tag.key, tag]));
  const originalByName = new Map(original.map((tag) => [tag.key, tag]));
  const changes: CustomTagChange[] = [];
  for (const tag of original) {
    if (!currentByName.has(tag.key)) changes.push({ kind: "removed", key: tag.key, originalValues: tag.values });
    else if (tagValues(currentByName.get(tag.key)!) !== tagValues(tag)) changes.push({ kind: "modified", key: tag.key, originalValues: tag.values, currentValues: currentByName.get(tag.key)!.values });
  }
  for (const tag of current) {
    if (!originalByName.has(tag.key)) changes.push({ kind: "added", key: tag.key, currentValues: tag.values });
  }
  return changes;
}

export function undoCustomTag(form: FormInstance<TagForm>, change: CustomTagChange) {
  const current = (form.getFieldValue("customTags") ?? []) as CustomTag[];
  let next: CustomTag[];
  if (change.kind === "removed") {
    next = [...current, { key: change.key, values: change.originalValues ?? [] }];
  } else if (change.kind === "added") {
    next = current.filter((tag) => tag.key !== change.key);
  } else {
    next = current.map((tag) => (tag.key === change.key ? { key: change.key, values: change.originalValues ?? [] } : tag));
  }
  form.setFieldValue("customTags", next);
}

export function splitGenreValues(value: string) {
  return [...new Set(value.split(/[;/,]/).map((genre) => genre.trim()).filter(Boolean))];
}

export function completeTagForm(values: Partial<TagForm>, original: AudioTrack): TagForm {
  const has = (field: keyof TagForm) => Object.prototype.hasOwnProperty.call(values, field);
  return {
    title: has("title") ? values.title ?? "" : original.title,
    artist: has("artist") ? values.artist ?? "" : original.artist,
    album: has("album") ? values.album ?? "" : original.album,
    albumArtist: has("albumArtist") ? values.albumArtist ?? "" : original.albumArtist,
    trackNumber: has("trackNumber") ? values.trackNumber : original.trackNumber,
    discNumber: has("discNumber") ? values.discNumber : original.discNumber,
    year: has("year") ? values.year ?? "" : original.year,
    genre: has("genre") ? values.genre ?? [] : splitGenreValues(original.genre),
    language: has("language") ? values.language ?? "" : original.language,
    composer: has("composer") ? values.composer ?? "" : original.composer,
    lyricist: has("lyricist") ? values.lyricist ?? "" : original.lyricist,
    copyright: has("copyright") ? values.copyright ?? "" : original.copyright,
    rating: has("rating") ? values.rating : original.rating,
    comment: has("comment") ? values.comment ?? "" : original.comment,
    lyrics: has("lyrics") ? values.lyrics ?? "" : original.lyrics,
    replayGainTrackGain: has("replayGainTrackGain") ? values.replayGainTrackGain ?? "" : original.replayGainTrackGain,
    replayGainTrackPeak: has("replayGainTrackPeak") ? values.replayGainTrackPeak ?? "" : original.replayGainTrackPeak,
    replayGainAlbumGain: has("replayGainAlbumGain") ? values.replayGainAlbumGain ?? "" : original.replayGainAlbumGain,
    replayGainAlbumPeak: has("replayGainAlbumPeak") ? values.replayGainAlbumPeak ?? "" : original.replayGainAlbumPeak,
    replayGainReferenceLoudness: has("replayGainReferenceLoudness") ? values.replayGainReferenceLoudness ?? "" : original.replayGainReferenceLoudness,
    coverDataUrl: has("coverDataUrl") ? values.coverDataUrl : undefined,
    removeCover: has("removeCover") ? values.removeCover ?? false : false,
    customTags: has("customTags") ? values.customTags ?? [] : [],
    posterOps: values.posterOps ?? [],
  };
}
