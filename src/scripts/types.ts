import type { ReportStatus } from "@/scripts/status";

export type Report = {
  id: string;

  name: string;

  placeName: string | null;
  lat: number;
  lng: number;
  resources: string[];

  covered: string[];

  status: ReportStatus;

  statusAt: string;

  note: string | null;

  contactName: string | null;
  contactPhone: string | null;
  createdAt: string;

  userId: string;
};

export type PetKind = "dog" | "cat" | "other";

/**
 * Whether it is a male or a female — the first thing somebody looking for their
 * dog knows about it. `null` is «no sé», the answer of whoever is looking at an
 * animal in the street and cannot tell, and also what a row published before the
 * question existed carries. Nothing on the page tells the two apart.
 */
export type PetSex = "male" | "female";

export type Pet = {
  id: string;
  kind: PetKind;
  sex: PetSex | null;
  photoPath: string;

  thumbUrl: string;

  photoUrl: string;
  /**
   * Where the animal is, when it is somewhere with a name: a vet, a shelter, an
   * organization. Not an address — whoever recognises their dog needs to know
   * who has it, not the corner it was found on. `null` for everything published
   * from the form or the bot: only maintainer SQL writes this.
   */
  placeName: string | null;
  /**
   * The code this pet carries in the register of whoever handed the batch over
   * (`ROYI-00012`). A whole batch shares one contact, so the code is what tells
   * one message from another: it travels in the `?text=` of the WhatsApp button
   * and in the link that opens this card. `null` for everything published from
   * the form or the bot — only the seeder writes it.
   */
  refCode: string | null;
  /**
   * Which app the button opens, and nothing more: the contact itself is not
   * readable from the browser and arrives one pet at a time. It is what lets the
   * button be painted right the first time instead of guessing WhatsApp and
   * changing its label when the contact lands.
   */
  contactType: PetContactType;
  createdAt: string;
  userId: string;
};

export type PetContactType =
  "phone" | "username" | "instagram_post" | "instagram_profile";
