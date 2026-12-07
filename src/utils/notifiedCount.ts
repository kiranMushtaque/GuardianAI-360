export function getNotifiedCount(incident: any, contacts: any[] = [], linkedGuardianCount: number = 0): number {
  if (!incident) return 0;
  const totalTargets = getTotalTargets(incident, contacts, linkedGuardianCount);

  let peopleCount = 0;
  if (Array.isArray(incident.guardians)) {
    const deliveredGuardians = incident.guardians.filter((g: any) => g.status === "delivered");
    const uniqueGuardianNames = new Set(deliveredGuardians.map((g: any) => g.name));
    peopleCount = uniqueGuardianNames.size;

    const contactNames = new Set((contacts || []).map((c: any) => c.name));
    const contactLogs = (incident.fcmLogs || []).filter((l: any) =>
      l.status === "DELIVERED" &&
      (contactNames.has(l.contactName) || (l.relationship && !["Parent / Guardian", "Child / Ward", "Family Member"].includes(l.relationship)))
    );
    const uniqueContactLogs = contactLogs.filter((l: any) => !uniqueGuardianNames.has(l.contactName));
    peopleCount += uniqueContactLogs.length;

    if (peopleCount === 0 && typeof incident.delivered === "number" && incident.delivered > 0) {
      const lgn = incident.linkedGuardiansNotified ?? incident.dispatchSummary?.linkedGuardiansNotified ?? 1;
      peopleCount = Math.min(incident.delivered, Math.max(1, lgn));
    }
  } else {
    const serverDelivered = incident.delivered;
    const hasServerResult = typeof serverDelivered === "number";
    const oldCount = hasServerResult
      ? (serverDelivered as number)
      : (incident.fcmLogs || []).filter((l: any) => l.status === "DELIVERED").length;
    const linkedGuardiansNotified =
      (incident as any).linkedGuardiansNotified ??
      (incident as any).dispatchSummary?.linkedGuardiansNotified ??
      0;
    peopleCount = Math.max(linkedGuardiansNotified ?? 0, oldCount);
  }

  return Math.min(Math.max(peopleCount, 0), totalTargets);
}

export function getTotalTargets(incident: any, contacts: any[] = [], linkedGuardianCount: number = 0): number {
  const contactCount = contacts?.length || 0;
  const linkedPlusContacts = linkedGuardianCount + contactCount;
  
  let guardiansArrayCount = 0;
  if (Array.isArray(incident?.guardians)) {
    const uniqueNames = new Set(incident.guardians.map((g: any) => g.name));
    guardiansArrayCount = uniqueNames.size;
  }

  let notifiedEstimate = 0;
  if (Array.isArray(incident?.guardians)) {
    const deliveredGuardians = incident.guardians.filter((g: any) => g.status === "delivered");
    notifiedEstimate = new Set(deliveredGuardians.map((g: any) => g.name)).size;
  } else {
    notifiedEstimate = incident?.linkedGuardiansNotified ?? incident?.dispatchSummary?.linkedGuardiansNotified ?? 0;
  }

  return Math.max(linkedPlusContacts, guardiansArrayCount, notifiedEstimate, 1);
}
