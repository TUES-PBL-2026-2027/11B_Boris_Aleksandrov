# Kubernetes и автоматично разгръщане

Как CallNine работи в локален Kubernetes клъстер и какво да покажете на защитата по ВОТ.

## Обяснено като за дете

Представете си **ресторант**.

| Нещо | В ресторанта | Какво прави при нас |
| --- | --- | --- |
| Docker образ | Замразено ястие в кутия | Програмата с всичко, от което има нужда |
| Контейнер | Стопленото ястие на масата | Програмата, докато работи |
| Dockerfile | Рецептата | Казва как се прави образът |
| Docker Compose | Един готвач с малка кухня | Пуска всичко на един компютър |
| Kubernetes | Управителят | Гледа всичко да работи. Ако някой падне, вика нов |
| Pod | Един работник | Едно работещо копие |
| Deployment | Заповедта „искам двама сервитьори“ | Държи нужния брой копия |
| Service | Телефонният номер на ресторанта | Не се сменя, дори работниците да се сменят |
| ConfigMap | Бележка на стената | Настройки, които всеки може да чете |
| Secret | Запечатан плик | Паролите |
| PV и PVC | Чекмеджето и бележката „трябва ми чекмедже“ | Тук е тетрадката с часовете. Работникът си тръгва, тетрадката остава |
| Registry | Складът с кутиите | Тук GitHub слага готовите образи |
| CI/CD | Робот | Опитва ястието, слага го в склада и сменя старото |
| Runner | Ръката на робота в нашата кухня | Програма на лаптопа, която изпълнява последната стъпка |

**Цялата история:** пишем код и го пращаме в GitHub. Роботът проверява дали работи. Ако да, слага го в кутия и я носи в склада. После казва на управителя: „Има нова кутия.“ Управителят пуска новия работник, изчаква го да се приготви и чак тогава освобождава стария. Клиентите не забелязват нищо.

## Пускане

Нужни са Docker, `kubectl` и [kind](https://kind.sigs.k8s.io) (`brew install kind`).

```sh
./infrastructure/k8s.sh up        # създава клъстера, изгражда образите и пуска всичко
./scripts/demo-data.sh k8s        # примерни данни
```

Отворете http://localhost:8090/staff. Входът е `staff@callnine.local`, а паролата е `STAFF_PASSWORD` от `.env.school`. Docker Compose версията на порт 8080 е отделна, с отделна база. Двете могат да работят едновременно.

`./infrastructure/k8s.sh delete` изтрива клъстера **заедно с базата в него**.

## Какво има в клъстера

```mermaid
flowchart LR
    U[Браузър<br/>localhost:8090] --> G
    subgraph K[Kubernetes, namespace callnine]
        G[gateway<br/>NodePort 30080] -->|/api/| A[api<br/>ClusterIP]
        G -->|/| W[web x2<br/>ClusterIP]
        A --> D[(db<br/>StatefulSet)]
        D --> C[PVC db-data] --> V[PV callnine-db]
        M[ConfigMap] -.-> A
        S[Secret] -.-> A
        S -.-> D
    end
```

| Файл в `k8s/` | Какво описва |
| --- | --- |
| `db.yaml` | PostgreSQL: `StatefulSet`, `Service`, `PersistentVolume`, `PersistentVolumeClaim` |
| `api.yaml`, `web.yaml` | Java и Next.js: `Deployment` и `Service` |
| `gateway.yaml` | Nginx: `Deployment` и `Service` от тип `NodePort`, единственият вход отвън |
| `config.yaml` | `ConfigMap` с настройките, които не са тайни |
| `secret.example.yaml` | Само формата на `Secret`. Истинският се създава от `.env.school` и не влиза в Git |
| `nginx.conf` | Общ за Compose и Kubernetes. Kustomize прави от него `ConfigMap` |
| `kustomization.yaml` | Списъкът с всичко, което се прилага |
| `kind.yaml` | Самият клъстер: един възел, порт 8090 |

## Pipeline

При push в `main` файлът `.github/workflows/ci.yml` изпълнява:

1. **test**: изгражда образите, пуска unit, API и браузърните тестове.
2. **publish**: качва образите в GitHub Container Registry с етикет SHA на къмита, за Intel и ARM.
3. **deploy**: на лаптопа, през self-hosted runner. Прилага манифестите с новия етикет и чака Pod-овете да са готови.

### Еднократна настройка на runner-а

GitHub няма достъп до клъстер на лаптоп. Затова на лаптопа работи runner, който сам пита GitHub за задачи.

1. **Първо сигурността.** Хранилището е публично, а runner-ът изпълнява команди на вашия компютър. В GitHub: Settings → Actions → General → „Approval for running fork pull request workflows“ изберете **Require approval for all external contributors**. Не одобрявайте чужди заявки, които променят `.github/workflows`.
2. **Инсталирайте го**, веднъж, в папка извън хранилището (за Mac с Apple процесор):

   ```sh
   mkdir -p ~/actions-runner && cd ~/actions-runner
   gh release download -R actions/runner -p 'actions-runner-osx-arm64-*.tar.gz'
   tar xzf actions-runner-osx-arm64-*.tar.gz
   ./config.sh --unattended --name laptop \
     --url https://github.com/TUES-PBL-2026-2027/11B_Boris_Aleksandrov \
     --token "$(gh api -X POST repos/TUES-PBL-2026-2027/11B_Boris_Aleksandrov/actions/runners/registration-token --jq .token)"
   ```

3. **Пускайте го** само когато искате да разгръщате. Прозорецът остава отворен, спира се с Ctrl+C:

   ```sh
   cd ~/actions-runner && ./run.sh
   ```

   Готов е, когато пише `Listening for Jobs`. Ако е спрян, стъпката `deploy` чака до 24 часа.

## Сценарий за защитата

Преди това: Docker работи, `./infrastructure/k8s.sh up` е минал, runner-ът показва „Listening for Jobs“.

За по-кратки команди: `kubectl config use-context kind-callnine && kubectl config set-context --current --namespace=callnine`

**1. Промяна.** Разгръща се само клонът `main`, затова първо минете на него:

```sh
git switch main && git pull
```

Сменете видим текст, например заглавие в `frontend/app/page.tsx`. После:

```sh
git commit -am "Change the headline" && git push
gh run watch
```

**2. Rolling update.** Докато върви `deploy`:

```sh
kubectl get pods -w
kubectl rollout history deployment/web
kubectl get deployment web -o wide        # етикетът е SHA на къмита
```

**3. Логове, описание и среда.**

```sh
kubectl logs deployment/api --tail=20
kubectl describe pod -l app=api
kubectl exec deployment/api -- printenv CLINIC_ID SCHOOL_JDBC_URL
```

Не пускайте само `env` пред комисията: показва и паролите.

**4. Данните остават.** Бройката преди и след изтриването е една и съща:

```sh
kubectl exec db-0 -- psql -U callnine -d callnine_school -c "select count(*) from appointments"
kubectl delete pod db-0
kubectl wait --for=condition=ready pod/db-0 --timeout=60s
kubectl exec db-0 -- psql -U callnine -d callnine_school -c "select count(*) from appointments"
kubectl get pv,pvc
```

**Ако `publish` се провали с `429 Too Many Requests`:** Maven Central, „магазинът“ за Java библиотеки, временно отказва. Кодът е наред. Повторете само провалената част:

```sh
gh run rerun --failed "$(gh run list -b main -L 1 --json databaseId --jq '.[0].databaseId')"
```

**Ако нещо се счупи:** `kubectl get pods` показва състоянието, `kubectl describe pod <име>` причината (най-долу, Events), а `kubectl logs <име> --previous` последните думи на спрял контейнер. `kubectl rollout undo deployment/api` връща предишната версия.

| Състояние | Обичайна причина |
| --- | --- |
| `ImagePullBackOff` | Няма такъв етикет или достъп до образа |
| `CreateContainerConfigError` | Липсва `Secret` или `ConfigMap` |
| `CrashLoopBackOff` | Приложението спира при старт; вижте логовете |
| `Pending` | Няма свободна памет или дискът не е свързан |

## Въпроси

- *Каква е разликата между Pod, Deployment и Service?* Pod е работещо копие. Deployment поддържа нужния брой копия и ги сменя при нова версия. Service е постоянен адрес пред тях, защото Pod-овете идват и си отиват.
- *Защо базата е StatefulSet?* Pod-ът винаги е `db-0` и новият не тръгва, преди старият да е спрял. Два PostgreSQL процеса върху един диск биха повредили данните.
- *PV или PVC?* PV е самият диск. PVC е заявката „трябва ми 1 GiB“. Pod-ът знае само за заявката, затова дискът може да се смени без промяна в него.
- *Къде физически са данните?* В папка на възела на kind (`hostPath`). Преживяват изтриване на Pod, но не и изтриване на целия клъстер. В облак PV би бил мрежов диск.
- *ConfigMap или Secret?* И двете дават настройки отвън. Secret е за пароли и достъпът до него се ограничава отделно. Base64 в него не е криптиране, затова файлът не е в Git.
- *Как обновяването не прекъсва сайта?* `maxUnavailable: 0`: старият Pod спира чак когато новият отговори на `readinessProbe`. `preStop` изчаква 5 секунди, за да спре да идва трафик.
- *Защо етикет SHA, а не `latest`?* Знаем точно кой код работи и можем да се върнем. С `latest` манифестът не се променя и Kubernetes не вижда нова версия.
- *Защо `api` е едно копие, а `web` две?* Две копия на `api` биха пратили напомнянето по SMS два пъти. `web` не пази нищо, затова може да е в колкото искате копия.
- *Защо и Compose, и Kubernetes?* Compose е за бърза работа на един компютър. Kubernetes сам рестартира, обновява без прекъсване и може да работи на много машини.
- *Как работят трите слоя заедно?* Docker опакова приложението в образ, pipeline-ът го проверява и качва, а Kubernetes го пуска и поддържа.
