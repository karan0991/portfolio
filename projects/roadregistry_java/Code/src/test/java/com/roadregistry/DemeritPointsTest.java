package com.roadregistry;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

public class DemeritPointsTest {

    private Person person;
    private Path personsFile = Paths.get("persons.txt");
    private Path demeritsFile = Paths.get("demerits.txt");

  @BeforeEach
    public void setup() throws IOException {
        // Cleaning up any existing data files before each test
        if (Files.exists(personsFile)) {
            Files.delete(personsFile);
        }
        if (Files.exists(demeritsFile)) {
            Files.delete(demeritsFile);
        }

        // Created an adult person (DOB: 1990)
        person = new Person("101s_d%&ABC", "Arnav", "Falah",
            "61|Mackenzie Street|Melbourne|Victoria|Australia", "15-11-1990");
        person.addPerson();
    }

   
    @Test
    public void testAddValidPoints() {
        // Added 3 valid demerit points on a valid date
        String result = person.addDemeritPoints("15-03-2024", 3);

        assertEquals("Success", result);  
        assertFalse(person.isSuspended()); 
    }

    @Test
    public void testAddPointsWithInvalidDateFormat() {
        // Invalid date format (should be DD-MM-YYYY)
        String result = person.addDemeritPoints("2024-03-15", 3);

        assertEquals("Failed", result); // Should return failure due to wrong format
    }

    @Test
    public void testAddPointsOutOfAllowedRange() {
        // Points should be between 1 and 6
        String result = person.addDemeritPoints("20-06-2024", 7);

        assertEquals("Failed", result); // 7 is invalid
    }

    @Test
    public void testAdultDriverGetsSuspended() {
        // Total 13 points added across the year — over adult limit (12 points)
        person.addDemeritPoints("01-01-2024", 6);
        person.addDemeritPoints("15-06-2024", 4);
        String result = person.addDemeritPoints("20-12-2024", 3);

        assertEquals("Success", result);  // Points added successfully
        assertTrue(person.isSuspended()); // Should now be suspended
    }

    @Test
    public void testYoungDriverGetsSuspended() {
        // Young driver under 21 (DOB: 2010 then age 14)

        Person youngDriver = new Person("78#$%^&XYZ", "Jamie", "Arnav",
            "456|Mackenzie Street|Melbourne|Victoria|Australia", "15-05-2010");
        youngDriver.addPerson();

        // 4 + 3 = 7 points, over the 6-point limit for young drivers
        youngDriver.addDemeritPoints("10-02-2024", 4);
        String result = youngDriver.addDemeritPoints("25-08-2024", 3);

        assertEquals("Success", result);
        assertTrue(youngDriver.isSuspended()); // Should be suspended
    }
}