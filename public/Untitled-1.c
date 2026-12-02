#include <stdio.h>

int main(void) {
    int code, codeCorrect = 1234;
    float solde = 50000.0f;
    float montant;

    printf("=== RETRAIT D'ARGENT ===\n");

    printf("Inserer la carte bancaire.\n");

    printf("Saisir le code secret : ");
    scanf("%d", &code);

    if (code == codeCorrect) {
        printf("Code valide.\n");

        printf("Saisir le montant a retirer : ");
        scanf("%f", &montant);

        if (montant > 0 && solde >= montant) {
            printf("Distribution des billets en cours...\n");

            solde = solde - montant;

            printf("Retrait effectue avec succes.\n");
            printf("Nouveau solde : %.2f FCFA\n", solde);
        } else {
            printf("Solde insuffisant ou montant invalide.\n");
        }

    } else {
        printf("Code incorrect.\n");
    }

    printf("Retirer la carte bancaire.\n");
    printf("Merci d'avoir utilise notre distributeur.\n");

    return 0;
}
