---
title: "Antipattern: methods that are too long"
lang: en
date: 2026-12-31
---

# Antipattern: methods that are too long

One `static` method that does everything, with a comment to announce each step:

```apex
public static void closeDeal(Id opportunityId) {
    // Load the opportunity
    Opportunity opp = [
        SELECT Id, Name, Amount, AccountId, OwnerId
        FROM Opportunity
        WHERE Id = :opportunityId
    ];

    // Check the amount
    if (opp.Amount == null || opp.Amount <= 0) {
        throw new IllegalArgumentException('The amount is required');
    }

    // Close the opportunity
    opp.StageName = 'Closed Won';
    opp.CloseDate = Date.today();
    update opp;

    // Rate the account
    Account acc = new Account(Id = opp.AccountId);
    if (opp.Amount > 100000) {
        acc.Rating = 'Hot';
    } else if (opp.Amount > 10000) {
        acc.Rating = 'Warm';
    } else {
        acc.Rating = 'Cold';
    }
    update acc;

    // Create the follow-up task
    Task followUp = new Task();
    followUp.Subject = 'Call the customer';
    followUp.WhatId = opp.Id;
    followUp.OwnerId = opp.OwnerId;
    followUp.ActivityDate = Date.today().addDays(7);
    insert followUp;

    // Notify the owner
    Messaging.SingleEmailMessage email = new Messaging.SingleEmailMessage();
    email.setTargetObjectId(opp.OwnerId);
    email.setSaveAsActivity(false);
    email.setSubject('Deal closed: ' + opp.Name);
    email.setPlainTextBody('Congratulations!');
    Messaging.sendEmail(new List<Messaging.SingleEmailMessage>{ email });
}
```

It loads, checks, saves, computes, creates a task and sends an email. And this is only an example: in a real codebase, it can run to 300 lines.

## How it happens

Nobody writes 300 lines in one go. You add an `if` for one request, then another. Each addition is small, and changing the existing method feels less risky than splitting it.

## What it costs

- **When reading**: you have to go through everything to find the rule you are looking for.
- **When changing it**: a variable declared at the top can be modified anywhere below.
- **When testing**: to check how `Rating` is computed, you have to create an account and an opportunity, run every step, then query the account again.

## Split it by step

The comments already show where to cut. Each step becomes a `static` method in the same class, and the comment becomes its name:

```apex
public static void closeDeal(Id opportunityId) {
    Opportunity opp = getOpportunity(opportunityId);

    checkAmount(opp);
    closeOpportunity(opp);
    rateAccount(opp);
    createFollowUpTask(opp);
    notifyOwner(opp);
}
```

`closeDeal` now reads like a table of contents. There is no object or new class to create.

Here is the `Rating` step. The others follow the same principle:

```apex
private static void rateAccount(Opportunity opp) {
    update new Account(
        Id = opp.AccountId,
        Rating = getRating(opp.Amount)
    );
}

@TestVisible
private static String getRating(Decimal amount) {
    if (amount > 100000) {
        return 'Hot';
    }
    if (amount > 10000) {
        return 'Warm';
    }
    return 'Cold';
}
```

The logic can now be tested in one line, without creating any data. If these methods are in a `DealService` class:

```apex
@IsTest
static void bigDealIsHot() {
    Assert.areEqual('Hot', DealService.getRating(200000));
}
```

## How long is too long?

There is no official threshold. Martin Fowler gets suspicious beyond half a dozen lines. PMD, the code analysis tool, reports an Apex method from 40 statements by default.

The number of lines is only a hint. Two questions are more useful:

- Do you need a comment to separate the steps?
- Is it hard to name the method without writing "and"?

Conversely, there is no need to split a short method that reads in one go. If the new method's name says no more than its code, leave the code where it is.

## Takeaway

One method, one step, one clear name.

## Sources

- [Improve Your Apex Code, Trailhead](https://trailhead.salesforce.com/content/learn/modules/success-cloud-coding-conventions/improve-your-apex-code-sc)
- [Function Length, Martin Fowler](https://www.martinfowler.com/bliki/FunctionLength.html)
- [Apex Design Rules, PMD](https://docs.pmd-code.org/latest/pmd_rules_apex_design.html)
