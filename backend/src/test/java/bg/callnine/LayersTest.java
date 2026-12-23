package bg.callnine;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.stream.Stream;

/** Keeps the architecture honest: web -> logic <- data, sms. */
class LayersTest {
    private static final Path SOURCES = Path.of("src/main/java/bg/callnine");

    @ParameterizedTest(name = "{0} does not use {1}")
    @CsvSource({
        "logic, web", "logic, data", "logic, sms", "logic, jdbc",
        "web, data", "web, sms", "web, jdbc",
        "data, web", "data, sms",
        "sms, web", "sms, data"
    })
    void layerDoesNotUse(String layer, String forbidden) throws IOException {
        List<Path> files;
        try (Stream<Path> all = Files.list(SOURCES.resolve(layer))) {
            files = all.toList();
        }
        assertFalse(files.isEmpty());
        String forbiddenImport =
                forbidden.equals("jdbc") ? "import org.springframework.jdbc" : "import bg.callnine." + forbidden;
        for (Path file : files)
            assertEquals(List.of(), Files.readAllLines(file).stream().filter(l -> l.startsWith(forbiddenImport)).toList());
    }
}
