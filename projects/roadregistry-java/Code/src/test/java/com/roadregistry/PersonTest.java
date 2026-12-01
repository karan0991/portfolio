package com.roadregistry;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import org.junit.jupiter.api.Test;

/**
 * Unit test for simple App.
 */
public class PersonTest {

    @Test
    public void testApp() {
        assertTrue(true);
    }

    // Tests the addPerson function

    @Test
    public void testAddPersonValid() {
        // This test checks if we can add a person when all their info is correct
        Person person = new Person("56s_d%&ABC", "Falah", "Faizal",
            "123|Highland Street|Melbourne|Victoria|Australia", "15-11-1990");
        assertTrue(person.addPerson());
    }

    @Test
    public void testAddPersonInvalidID() {
        // This test checks that a wrong ID is not accepted
        Person person = new Person("12abcdefABC", "Falah", "Faizal",
            "123|Highland Street|Melbourne|Victoria|Australia", "15-11-1990");
        assertFalse(person.addPerson());
    }

    @Test
    public void testAddPersonInvalidAddress() {
        // This test checks that if the state is not Victoria, it should fail
        Person person = new Person("56s_d%&ABC", "Falah", "Faizal",
            "123|Highland Street|Melbourne|NSW|Australia", "15-11-1990");
        assertFalse(person.addPerson());
    }

    @Test
    public void testAddPersonInvalidDateOfBirth() {
        // This test checks that a wrongly written birthday is rejected
        Person person = new Person("56s_d%&ABC", "Falah", "Faizal",
            "123|Highland Street|Melbourne|Victoria|Australia", "1990-11-15");
        assertFalse(person.addPerson());
    }

    @Test
    public void testAddPersonInvalidFinalChars() {
        // This test checks that if the last two characters in the ID aren't capital letters, it should fail
        Person person = new Person("56s_d%&f1", "Falah", "Faizal",
            "123|Highland Street|Melbourne|Victoria|Australia", "15-11-1990");
        assertFalse(person.addPerson());
    }

    // Tests the updatePersonalDetails function

    @Test
    public void testUpdateDetailsValidChange() {
        // This test checks if we can change user details when we properly follow the rules
        Person person = new Person("56s_d%&ABC", "Falah", "Faizal",
            "123|Highland Street|Melbourne|Victoria|Australia", "15-11-1990");
        person.addPerson();

        boolean updated = person.updatePersonalDetails(
            "56s_d%&CAB", "Jane", "Smith",
            "124|Highland Street|Melbourne|Victoria|Australia", "15-11-1990");
        assertTrue(updated);
    }

    @Test
    public void testUpdateDetailsChangeUnderageAddressInvalid() {
        // This test checks that we can't change the address of someone under 18
        Person person = new Person("56s_d%&ABC", "Falah", "Faizal",
            "123|Highland Street|Melbourne|Victoria|Australia", "15-11-2010");
        person.addPerson();

        boolean updated = person.updatePersonalDetails(
            "56s_d%&AB", "Falah", "Faizal",
            "999|New Street|Melbourne|Victoria|Australia", "15-11-2010");
        assertFalse(updated);
    }

    @Test
    public void testUpdateDetailsBirthdateAndOtherChangeFalse() {
         // This test checks that if you change the birthday, you can't change anything else
        Person person = new Person("56s_d%&ABC", "Falah", "Faizal",
            "123|Highland Street|Melbourne|Victoria|Australia", "15-11-1990");
        person.addPerson();

        boolean updated = person.updatePersonalDetails(
            "56s_d%&ABC", "Jane", "Smith",
            "124|Highland Street|Melbourne|Victoria|Australia", "01-01-1995");
        assertFalse(updated);
    }

    @Test
    public void testUpdateDetailsEvenDigitIDChangeNotAllowed() {
        // This test checks that if the first digit in the ID is even, it can't be changed
        Person person = new Person("24s_d%&ABC", "Falah", "Faizal",
            "123|Highland Street|Melbourne|Victoria|Australia", "15-11-1990");
        person.addPerson();

        boolean updated = person.updatePersonalDetails(
            "26s_d%&XY", "Falah", "Faizal",
            "123|Highland Street|Melbourne|Victoria|Australia", "15-11-1990");
        assertFalse(updated);
    }

    @Test
    public void testUpdateDetailsBirthdateOnlyChangeValid() {
        // This test checks that you CAN change the birthday if that's the only thing you change.
        Person person = new Person("56s_d%&ABC", "Falah", "Faizal",
            "123|Highland Street|Melbourne|Victoria|Australia", "15-11-1990");
        person.addPerson();

        boolean updated = person.updatePersonalDetails(
            "56s_d%&ABC", "Falah", "Faizal",
            "123|Highland Street|Melbourne|Victoria|Australia", "01-01-1995");
        assertTrue(updated);
    }



















}