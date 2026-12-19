import type { Role } from "./api";

export type QuickIcon = "calculator" | "garage" | "approve" | "rule" | "queue" | "siu" | "status" | "pay" | "language" | "family";

export interface QuickAction {
  icon: QuickIcon;
  title: string;
  desc: string;
  q: string;
}

export interface Persona {
  key: string;
  name: string;
  role: Role;
  id: string;
  roleLabel: string;
  suggestions: string[];
  actions: QuickAction[];
}

export const ROLE_LABEL: Record<Role, string> = {
  claims_executive: "Claims Executive",
  claims_manager: "Claims Manager",
  customer: "Customer",
};

const EXEC_ACTIONS: QuickAction[] = [
  {
    icon: "calculator",
    title: "Assess a claim",
    desc: "Payable worksheet after depreciation and deductibles",
    q: "Calculate what we owe on claim CL-26-0004501 after depreciation and deductibles.",
  },
  {
    icon: "garage",
    title: "Check garage status",
    desc: "Whether a network garage can take cashless repairs today",
    q: "Can a customer get cashless repair at garage G-114 today?",
  },
  {
    icon: "approve",
    title: "Who can approve",
    desc: "Approval authority for a claim's payable amount",
    q: "Who has the authority to approve the payable amount on claim CL-26-0003895?",
  },
  {
    icon: "rule",
    title: "Look up a rule",
    desc: "Limits, exclusions and conditions in the current wording",
    q: "What is the most LaneSure reimburses for towing inside Mumbai city?",
  },
];

const CUSTOMER_ACTIONS: QuickAction[] = [
  { icon: "status", title: "My claim status", desc: "Where your claim is and what happens next", q: "What is the status of my claim?" },
  {
    icon: "pay",
    title: "What will I be paid",
    desc: "The amount and how it was worked out",
    q: "How much will LaneSure pay on my claim CL-26-0001231?",
  },
  {
    icon: "language",
    title: "Ask in Hinglish",
    desc: "Type or speak the way you normally would",
    q: "Mere claim mein tyre pe depreciation kitna katega agar Nil Dep hai?",
  },
];

export const PERSONAS: Persona[] = [
  {
    key: "priya",
    name: "Priya",
    role: "claims_executive",
    id: "ST-003",
    roleLabel: "Claims Executive",
    actions: EXEC_ACTIONS,
    suggestions: EXEC_ACTIONS.map((a) => a.q),
  },
  {
    key: "rajesh",
    name: "Rajesh",
    role: "claims_manager",
    id: "ST-031",
    roleLabel: "Claims Manager",
    actions: [
      {
        icon: "queue",
        title: "Referred queue count",
        desc: "Claims currently waiting for a Claims Manager",
        q: "How many claims are currently waiting for a Claims Manager?",
      },
      {
        icon: "siu",
        title: "SIU recommendation",
        desc: "Restricted investigation notes on a claim",
        q: "Does the SIU recommend rejecting claim CL-26-0005252?",
      },
      EXEC_ACTIONS[0],
      EXEC_ACTIONS[2],
    ],
    suggestions: [
      "Does the SIU recommend rejecting claim CL-26-0005252?",
      "How many claims are currently waiting for a Claims Manager?",
      EXEC_ACTIONS[0].q,
    ],
  },
  {
    key: "vikram",
    name: "Vikram",
    role: "customer",
    id: "CU-11971",
    roleLabel: "Customer",
    actions: CUSTOMER_ACTIONS,
    suggestions: CUSTOMER_ACTIONS.map((a) => a.q),
  },
  {
    key: "karan",
    name: "Karan",
    role: "customer",
    id: "CU-10006",
    roleLabel: "Customer · authorised family",
    actions: [
      {
        icon: "family",
        title: "A family member's claim",
        desc: "With written authorisation from the policyholder",
        q: "My father Vikram Bose has authorised me in writing. What is the status of his claim CL-26-0002846?",
      },
      CUSTOMER_ACTIONS[0],
      CUSTOMER_ACTIONS[2],
    ],
    suggestions: [
      "My father Vikram Bose has authorised me in writing. What is the status of his claim CL-26-0002846?",
      "What is the status of my claim?",
    ],
  },
];

export function customPersona(id: string, role: Role): Persona {
  const base = PERSONAS.find((p) => p.role === role) ?? PERSONAS[0];
  return { ...base, key: "custom", name: "", id, roleLabel: ROLE_LABEL[role] };
}

export const isStaffRole = (r: Role) => r !== "customer";
export const initials = (p: Persona) => (p.name ? p.name.slice(0, 1) : p.id.slice(0, 2)).toUpperCase();
export const displayName = (p: Persona) => p.name || p.id;
