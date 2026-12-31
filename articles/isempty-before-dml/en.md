---
title: "Antipattern: checking isEmpty() before DML"
lang: en
date: 2026-12-31
---

# Antipattern: checking `isEmpty()` before DML

You will find this check in almost every Apex codebase:

```apex
insert new Contact(LastName = 'Doe', Email = 'doe@example.com');

List<Contact> contacts = [SELECT Id, Email FROM Contact];
List<Contact> contactsToUpdate = new List<Contact>();

for (Contact con : contacts) {
    if (con.Email == null) {
        con.HasOptedOutOfEmail = true;
        contactsToUpdate.add(con);
    }
}

if (!contactsToUpdate.isEmpty()) {
    update contactsToUpdate;
}
```
{: .run}

The `if` is unnecessary. You can simply write:

```apex
update contactsToUpdate;
```

The contact already has an email, so the list stays empty. Run the example, then remove the `if` and run it again: the log still shows a single DML statement, the one from the `insert`.

## Why people write it

A transaction, synchronous or asynchronous, gets 150 DML statements. Nobody wants to waste one when there is nothing to save.

But Apex already takes care of it: DML on an empty list throws no exception and uses no DML statement.

## Check it yourself

Run this in *Execute Anonymous*:

```apex
List<Account> accounts = new List<Account>();

insert accounts;
update accounts;
delete accounts;

System.debug(Limits.getDmlStatements()); // 0
```
{: .run}

## What the check costs

At runtime, next to nothing. The cost is in reading and testing:

- three lines instead of one, repeated for every DML operation;
- one more branch to understand, which suggests that the empty case is dangerous.

## The check does not protect you from a `null` list

An empty list and a `null` list are two different things. DML on a `null` list throws a `NullPointerException`, but so does `isEmpty()`:

```apex
List<Account> accounts; // null

if (!accounts.isEmpty()) { // NullPointerException
    update accounts;
}
```
{: .run}

The right protection is to initialize the list when you declare it.

## When to keep an `isEmpty()`

**When it avoids something other than the DML.** A SOQL query counts against the limits even if it returns nothing. Here, returning early is worthwhile:

```apex
if (accountIds.isEmpty()) {
    return;
}

List<Contact> contacts = [
    SELECT Id, Email
    FROM Contact
    WHERE AccountId IN :accountIds
];
```

**In a Flow.** The rules are different. According to tests by Salesforce Time (2021), *Create Records* on an empty collection uses a DML statement, and *Delete Records* with no records fails. A *Decision* element is still useful there.

## Takeaway

Initialize your lists, keep DML out of loops, and let Apex handle the empty case.

## Sources

- [How to check if list is empty in Apex, Beyond the Cloud](https://blog.beyondthecloud.dev/blog/how-to-check-if-list-is-empty-in-apex)
- [DML Operations for an Empty List in Flow, Salesforce Time](https://salesforcetime.com/2021/10/05/dml-operations-for-an-empty-list-in-flow/)
