# Novika

Novika helps you check npm dependency updates before installing them in your project. It tests each update in a temporary copy, runs your project's `test` and `build` scripts when available, and lets you choose which passing updates to apply.

## Quick start

### 1. Install Novika

You only need to install Novika once:

```bash
npm install --global novika
```

The npm page may show `npm i novika`. That installs Novika locally in the current project; run it there with `npx novika`. The global command above lets you run `novika` from any project without adding it as a dependency to each one.

### 2. Open the project you want to check

In your terminal, go to the folder that contains the project's `package.json`:

```bash
cd /path/to/your-project
```

Replace `/path/to/your-project` with your project's actual folder path.

### 3. Run Novika

```bash
novika
```

You can also run Novika from anywhere by passing the project folder as an argument:

```bash
novika /path/to/your-project
```

Novika asks questions in the terminal. Run it in a terminal where you can use the keyboard to answer the prompts.

## Before you start

The project you want to check must use npm and have:

- A `package.json` file
- A `package-lock.json` or `npm-shrinkwrap.json` file
- Node.js 18 or newer installed

Novika also needs access to the npm registry to find and download package versions.

If your project does not have a lockfile yet, open its folder in a terminal and run:

```bash
npm install
```

## Use Novika

When Novika starts, choose one of these modes:

- **Check updates:** Check candidates first, then choose whether to apply any that pass.
- **Check updates, then install the ones that pass:** Check candidates and go straight to the final confirmation for passing updates.
- **Cancel:** Exit without checking or changing the project.

Next, choose **All outdated dependencies** or select one dependency. Novika checks direct dependencies listed in the project's `package.json`.

For each selected dependency, Novika:

1. Makes a temporary copy of the project.
2. Installs the latest version reported by npm in that copy. Candidate package install scripts are disabled during this step.
3. Runs the project's `test` and `build` scripts if those scripts are defined.
4. Reports whether the update passed, failed, or could not be verified.

In **Check updates** mode, choose all passing updates, one passing update, or **Leave the project unchanged**. Novika then shows the exact package versions it plans to update. Confirm only if you want npm to apply those changes to your project.

## What Novika changes

Novika does not change your project's `package.json` or lockfile while it is checking candidates. It deletes the temporary copies after each check. npm may keep downloaded packages in its local cache.

The final install runs npm in your real project and may run package lifecycle scripts. Novika asks for confirmation first. If you decline, it leaves the project files unchanged.

If the final install fails, Novika restores the original `package.json` and lockfile. The `node_modules` folder may still need repair; run `npm install` in your project if needed.

## Read the results

- **Passed:** The candidate installed in the temporary copy, and every available `test` and `build` script completed successfully. Novika can offer this update for installation.
- **Failed:** The candidate could not be installed, or a project check failed. Novika will not offer this update. A failing check may already fail with your current dependency version; Novika does not compare against the original version.
- **Unverified:** The project has no `test` or `build` script. Novika installed the candidate in a temporary copy but had no project checks to run, so it will not offer the update for installation.

A passing result means the checks that ran succeeded. It cannot guarantee that every part of your project works with the update.

## Run Novika from its source code

To work on Novika itself or run it from a local copy, open the Novika source folder in a terminal and run:

```bash
npm install
npm run build
```

To check another project with the local build:

```bash
npm start -- /path/to/your-project
```

To check the current folder instead, leave off the path:

```bash
npm start
```

After you change Novika's TypeScript source, run `npm run build` again before testing the change.

## Common questions

### Novika says it cannot find a lockfile

Run `npm install` in the project you want to check. Then run Novika again.

### Novika says there are no outdated dependencies

Novika did not find outdated direct dependencies listed in your `package.json`. It does not check transitive dependencies on their own.

### An update failed

Read the reason Novika prints. You can keep the current version, fix the reported issue, or run the failed command on your project to investigate. Novika checks each dependency separately, so it does not test whether several updates work together.

### Novika cannot reach npm

Check your internet connection and npm registry settings, then run the check again.

## Command reference

```text
novika [project-directory]
novika --help
```

The project directory is optional. If you omit it, Novika checks the current directory. The only command-line option is `--help` (or `-h`).

## Current limits

- Novika supports npm projects only.
- It tests the latest version reported by npm, not every version between the installed and latest versions.
- It checks one dependency at a time and does not test update combinations.
- It runs only the project's `test` and `build` scripts.
