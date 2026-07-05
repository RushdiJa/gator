import process from "process";
import { CommandsRegistry, registerCommand, handlerLogin, 
    runCommand, handlerRegister, handlerReset, handlerUsersList, handlerAgg} from "./config";

async function main(): Promise<void> {
    const commandRegistry: CommandsRegistry = {};
    registerCommand(commandRegistry, "login", handlerLogin);
    registerCommand(commandRegistry, "register", handlerRegister);
    registerCommand(commandRegistry, "reset", handlerReset);
    registerCommand(commandRegistry, "users", handlerUsersList);
    registerCommand(commandRegistry, "agg", handlerAgg);

    const [, , ...cliArgs] = process.argv;
    try{
        if(cliArgs.length === 0) {
            throw new Error("No command provided. Please provide a command to execute.");
        }
        const [command, ...commandArgs] = cliArgs;
        
        await runCommand(commandRegistry, command, ...commandArgs);
    }
    catch (error) {
        console.log(error);
        process.exit(1);
    }
    process.exit(0);
}

main();
