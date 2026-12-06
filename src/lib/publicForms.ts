import { z } from "zod";
import { emailField, requiredText } from "@/lib/validation";

// Length limits for the public forms, shared by the schemas below and the
// form fields (maxLength), so a visitor can't type more than the server takes.
export const CONTACT_NAME_MAX_LENGTH = 100;
export const CONTACT_MESSAGE_MAX_LENGTH = 2000;
export const REVIEW_NAME_MAX_LENGTH = 100;
export const REVIEW_COMMENT_MAX_LENGTH = 1000;

// Used both by the forms (with their Persian messages) and by the API
// routes, so the two can't drift apart.
export const contactMessageSchema = z.object({
  name: requiredText(CONTACT_NAME_MAX_LENGTH),
  email: emailField,
  message: requiredText(CONTACT_MESSAGE_MAX_LENGTH),
});

export const newsletterSchema = z.object({
  email: emailField,
});

// The text fields of the review form. The rating is picked with stars, so it
// always has a value; the reviews API checks all of it again.
export const reviewFormSchema = z.object({
  name: requiredText(REVIEW_NAME_MAX_LENGTH),
  comment: requiredText(REVIEW_COMMENT_MAX_LENGTH),
});
