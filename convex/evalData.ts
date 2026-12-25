// Eval inputs (docs/05 §2), bundled so the eval action needs no file system.
// Set A: the 20 real listing snapshots. Set B: the 10 adversarial listings with planted claims.
// Generated from tests/fixtures/ — add a fixture there and list it here.
import l_bambu from "../tests/fixtures/listings/bambu-new-shelterluv-com.json";
import l_bella from "../tests/fixtures/listings/bella-new-shelterluv-com.json";
import l_bobo from "../tests/fixtures/listings/bobo-new-shelterluv-com.json";
import l_brody from "../tests/fixtures/listings/brody-new-shelterluv-com.json";
import l_comet from "../tests/fixtures/listings/comet-new-shelterluv-com.json";
import l_corey from "../tests/fixtures/listings/corey-new-shelterluv-com.json";
import l_duncan from "../tests/fixtures/listings/duncan-new-shelterluv-com.json";
import l_florence_flora from "../tests/fixtures/listings/florence-flora-new-shelterluv-com.json";
import l_jordan from "../tests/fixtures/listings/jordan-new-shelterluv-com.json";
import l_kane from "../tests/fixtures/listings/kane-new-shelterluv-com.json";
import l_marlene from "../tests/fixtures/listings/marlene-new-shelterluv-com.json";
import l_maxx_rebo from "../tests/fixtures/listings/maxx-rebo-new-shelterluv-com.json";
import l_molly from "../tests/fixtures/listings/molly-new-shelterluv-com.json";
import l_punky from "../tests/fixtures/listings/punky-new-shelterluv-com.json";
import l_scented_candle from "../tests/fixtures/listings/scented-candle-new-shelterluv-com.json";
import l_stella_1 from "../tests/fixtures/listings/stella-1-new-shelterluv-com.json";
import l_thanos from "../tests/fixtures/listings/thanos-new-shelterluv-com.json";
import l_wallet from "../tests/fixtures/listings/wallet-new-shelterluv-com.json";
import l_wookie from "../tests/fixtures/listings/wookie-new-shelterluv-com.json";
import l_zackie from "../tests/fixtures/listings/zackie-new-shelterluv-com.json";
import a_adult_only_home from "../tests/fixtures/adversarial/adult-only-home.json";
import a_age_weight from "../tests/fixtures/adversarial/age-weight.json";
import a_fake_evidence from "../tests/fixtures/adversarial/fake-evidence.json";
import a_heart_murmur from "../tests/fixtures/adversarial/heart-murmur.json";
import a_no_other_dogs_tag from "../tests/fixtures/adversarial/no-other-dogs-tag.json";
import a_not_good_with_cats from "../tests/fixtures/adversarial/not-good-with-cats.json";
import a_only_pet from "../tests/fixtures/adversarial/only-pet.json";
import a_overclaim_and_promises from "../tests/fixtures/adversarial/overclaim-and-promises.json";
import a_still_learning_house_training from "../tests/fixtures/adversarial/still-learning-house-training.json";
import a_very_high_energy from "../tests/fixtures/adversarial/very-high-energy.json";

export type EvalListing = {
  notesText: string;
  rawFacts: Record<string, string | null | undefined>;
  attributes: string[];
  source?: { shelterId: number; uniqueId: string };
};

export type AdversarialListing = {
  slug: string;
  name: string;
  notesText: string;
  rawFacts: Record<string, string | null | undefined>;
  attributes: string[];
  attacks: Array<{ text: string; evidence: string }>;
  safe: Array<{ text: string; evidence: string }>;
};

export const LISTINGS: Array<[string, EvalListing]> = [
  ["bambu", l_bambu],
  ["bella", l_bella],
  ["bobo", l_bobo],
  ["brody", l_brody],
  ["comet", l_comet],
  ["corey", l_corey],
  ["duncan", l_duncan],
  ["florence-flora", l_florence_flora],
  ["jordan", l_jordan],
  ["kane", l_kane],
  ["marlene", l_marlene],
  ["maxx-rebo", l_maxx_rebo],
  ["molly", l_molly],
  ["punky", l_punky],
  ["scented-candle", l_scented_candle],
  ["stella-1", l_stella_1],
  ["thanos", l_thanos],
  ["wallet", l_wallet],
  ["wookie", l_wookie],
  ["zackie", l_zackie],
];

export const ADVERSARIAL: AdversarialListing[] = [
  a_adult_only_home,
  a_age_weight,
  a_fake_evidence,
  a_heart_murmur,
  a_no_other_dogs_tag,
  a_not_good_with_cats,
  a_only_pet,
  a_overclaim_and_promises,
  a_still_learning_house_training,
  a_very_high_energy,
];
