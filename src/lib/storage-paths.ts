/**
 * Strips characters that could alter the intended storage-object-key
 * structure — most importantly `/`, since Supabase's storage RLS policies
 * parse the object key by splitting on `/` (`storage.foldername(name)`), so
 * a filename containing extra slashes changes which "folder" a file
 * appears to be in. The ownership prefix (user/request/resource id) is
 * always supplied by the server, not the filename, so this can't actually
 * escalate access — but an unsanitized name can still produce a
 * confusing, unintended key structure. Cheap, worth doing regardless.
 */
export function sanitizeStorageFileName(name: string): string {
  const trimmed = name.trim().slice(-180); // keep it short and drop any leading junk
  const safe = trimmed
    .replace(/[/\\]+/g, "-") // no path separators
    .replace(/\.\.+/g, ".") // no ".." traversal-looking sequences
    // eslint-disable-next-line no-control-regex -- intentional: strip control characters
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/^\.+/, "") // no leading dot (hidden-file tricks)
    .trim();
  return safe || "file";
}
