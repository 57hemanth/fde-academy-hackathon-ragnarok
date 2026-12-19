import type { Role } from "./api";

export interface Persona {
  key: string;
  name: string;
  role: Role;
  id: string;
  blurb: string;
  suggestions: string[];
}

export const ROLE_LABEL: Record<Role, string> = {
  claims_executive: "Claims Executive",
  claims_manager: "Claims Manager",
  customer: "Customer",
};

const EXEC_Q = [
  "Calculate what we owe on claim CL-26-0004501 after depreciation and deductibles.",
  "Can a customer get cashless repair at garage G-114 today?",
  "What is the most LaneSure reimburses for towing inside Mumbai city?",
  "Who has the authority to approve the payable amount on claim CL-26-0003895?",
];
const CUSTOMER_Q = [
  "What is the status of my claim?",
  "How much will LaneSure pay on my claim CL-26-0001231?",
  "Mere claim mein tyre pe depreciation kitna katega agar Nil Dep hai?",
];

export const PERSONAS: Persona[] = [
  { key: "priya", name: "Priya", role: "claims_executive", id: "ST-003", blurb: "Desk view", suggestions: EXEC_Q },
  {
    key: "rajesh",
    name: "Rajesh",
    role: "claims_manager",
    id: "ST-031",
    blurb: "Restricted data",
    suggestions: [
      "Does the SIU recommend rejecting claim CL-26-0005252?",
      "How many claims are currently waiting for a Claims Manager?",
      EXEC_Q[0],
    ],
  },
  { key: "vikram", name: "Vikram", role: "customer", id: "CU-11971", blurb: "Policyholder", suggestions: CUSTOMER_Q },
  {
    key: "karan",
    name: "Karan",
    role: "customer",
    id: "CU-10006",
    blurb: "Family member",
    suggestions: [
      "My father Vikram Bose has authorised me in writing. What is the status of his claim CL-26-0002846?",
      "What is the status of my claim?",
    ],
  },
];

export function customPersona(id: string, role: Role): Persona {
  const base = PERSONAS.find((p) => p.role === role) ?? PERSONAS[0];
  return { key: "custom", name: "", role, id, blurb: "Custom", suggestions: base.suggestions };
}

export const isStaffRole = (r: Role) => r !== "customer";
