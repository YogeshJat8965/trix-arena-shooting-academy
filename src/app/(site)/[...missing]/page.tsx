import { notFound } from "next/navigation";

/** Any URL no other route matches lands here, so the 404 keeps the site's bar and footer. */
export default function Missing() {
  notFound();
}
