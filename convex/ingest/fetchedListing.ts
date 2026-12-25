// Validator for what the fetch step hands to saveListing (shared by both runtimes).
import { v, type Infer } from "convex/values";
import { fetchedVia, rawFacts } from "../schema";

export const fetchedListing = v.object({
  fetchedVia,
  notesText: v.string(),
  rawFacts,
  photoUrl: v.optional(v.string()),
  httpStatus: v.optional(v.number()),
  attributes: v.array(v.string()),
  shelterName: v.optional(v.string()),
  shelterDomain: v.string(),
  shelterluv: v.optional(
    v.object({
      shelterId: v.number(),
      uniqueId: v.string(),
      listed: v.boolean(), // present in the shelter's available-animals list right now
      intakeUnixSeconds: v.optional(v.number()),
    }),
  ),
  contactsRemoved: v.number(),
});

export type FetchedListing = Infer<typeof fetchedListing>;
